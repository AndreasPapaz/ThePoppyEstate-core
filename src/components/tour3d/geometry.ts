import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BUILDING_LENGTH_FT as L,
  BUILDING_WIDTH_FT as W,
  FACADE_AXIS,
  FACADE_OPENINGS,
  FIRE_ESCAPE,
  PARKING_LOT,
  PATIO,
  ROOF_FT,
  STOREY_HEIGHTS_FT,
  storeyBase,
  TOWER,
  type Facade,
  type Floor,
  type Opening,
  type Pt,
  type Rect,
} from "@/content/tourSpace";
import { pointInPolygon } from "@/lib/tourGeometry";
import surroundings from "@/content/tourSurroundings.json";

/** Scene units are feet. Plan (x, y) maps to world (X, Z) with the building centred on the origin. */
export const wx = (x: number) => x - L / 2;
export const wz = (y: number) => y - W / 2;
export const toWorld = ([x, y]: Pt, h = 0) => new THREE.Vector3(wx(x), h, wz(y));

export const WALL_T = 1.2;
const LOW_WALL_FT = 3.2;

const nonIndexed = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

/** Merge geometries that may mix indexed and non-indexed, keeping position/normal/uv only. */
export function merge(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = geoms.map((g) => {
    const n = nonIndexed(g);
    for (const name of Object.keys(n.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) n.deleteAttribute(name);
    if (!n.attributes.uv) n.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((n.attributes.position.count) * 2), 2));
    return n;
  });
  const hasColor = prepared.some((g) => g.attributes.color);
  if (hasColor)
    for (const g of prepared)
      if (!g.attributes.color) g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  const merged = mergeGeometries(prepared, false);
  if (!merged) throw new Error("Could not merge tour geometry");
  return merged;
}

/** A box whose UVs are in feet on every face, so tiling textures keep their real-world scale. */
export function boxFt(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // Face order: +x, -x, +y, -y, +z, -z (4 vertices each).
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
    }
  return g;
}

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);

/* --------------------------------------------------------------- facades */

/** Matrix taking facade-local (u along facade, v up, d into the wall) to world, plus where the outer face is. */
function facadeTransform(facade: Facade, base: number) {
  const m = new THREE.Matrix4();
  switch (facade) {
    case "ne":
      return { m: m.makeTranslation(-L / 2, base, -W / 2), outerD: 0, len: L };
    case "sw":
      return { m: m.makeTranslation(-L / 2, base, W / 2 - WALL_T), outerD: WALL_T, len: L };
    case "nw":
      return { m: new THREE.Matrix4().makeTranslation(-L / 2 + WALL_T, base, -W / 2).multiply(m.makeRotationY(-Math.PI / 2)), outerD: WALL_T, len: W };
    case "se":
      return { m: new THREE.Matrix4().makeTranslation(L / 2, base, -W / 2).multiply(m.makeRotationY(-Math.PI / 2)), outerD: 0, len: W };
  }
}

function openingSpan(storey: number, o: Opening): [number, number] {
  if (storey === 0) {
    if (o.kind === "door") return [0, 8.5];
    if (o.kind === "glass-door") return [0, 10];
    return [3, 11];
  }
  return [2.8, 9.3];
}

export type StoreyGeometry = { wall: THREE.BufferGeometry; glass: THREE.BufferGeometry; frames: THREE.BufferGeometry };

/** Full-height exterior walls of one storey, with window/door holes, glass and black frames. */
export function buildStorey(storey: number): StoreyGeometry {
  const base = storeyBase(storey);
  const h = STOREY_HEIGHTS_FT[storey];
  const walls: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const frames: THREE.BufferGeometry[] = [];

  for (const facade of Object.keys(FACADE_AXIS) as Facade[]) {
    const { m, outerD, len } = facadeTransform(facade, base);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0).lineTo(len, 0).lineTo(len, h).lineTo(0, h).lineTo(0, 0);
    const inset = outerD === 0 ? 0.45 : WALL_T - 0.45;
    for (const o of FACADE_OPENINGS[facade][storey] ?? []) {
      const [v0, v1] = openingSpan(storey, o);
      const u0 = Math.max(0.6, o.at - o.width / 2);
      const u1 = Math.min(len - 0.6, o.at + o.width / 2);
      const hole = new THREE.Path();
      hole.moveTo(u0, v0).lineTo(u0, v1).lineTo(u1, v1).lineTo(u1, v0).lineTo(u0, v0);
      shape.holes.push(hole);

      const gw = u1 - u0;
      const gh = v1 - v0;
      glass.push(at(new THREE.PlaneGeometry(gw, gh), (u0 + u1) / 2, (v0 + v1) / 2, inset).applyMatrix4(m));
      const bar = 0.28;
      const fd = 0.3;
      const parts = [
        at(boxFt(gw, bar, fd), (u0 + u1) / 2, v0 + bar / 2, inset),
        at(boxFt(gw, bar, fd), (u0 + u1) / 2, v1 - bar / 2, inset),
        at(boxFt(bar, gh, fd), u0 + bar / 2, (v0 + v1) / 2, inset),
        at(boxFt(bar, gh, fd), u1 - bar / 2, (v0 + v1) / 2, inset),
      ];
      if (o.kind !== "door") parts.push(at(boxFt(gw, bar * 0.8, fd), (u0 + u1) / 2, v0 + gh * (o.kind === "glass-door" ? 0.62 : 0.5), inset));
      if (gw > 5.5) parts.push(at(boxFt(bar * 0.8, gh, fd), (u0 + u1) / 2, (v0 + v1) / 2, inset));
      if (o.kind === "glass-door" || gw > 5.5)
        for (const f of [0.25, 0.75]) parts.push(at(boxFt(bar * 0.5, gh, fd * 0.8), u0 + gw * f, (v0 + v1) / 2, inset));
      frames.push(...parts.map((p) => p.applyMatrix4(m)));
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: WALL_T, bevelEnabled: false });
    walls.push(g.applyMatrix4(m));
  }
  return { wall: merge(walls), glass: merge(glass), frames: merge(frames) };
}

/** Knee-high perimeter wall shown for the selected floor in the cutaway. */
export function buildLowWalls(storey: number) {
  const base = storeyBase(storey);
  const h = LOW_WALL_FT;
  return merge([
    at(boxFt(L, h, WALL_T), 0, base + h / 2, -W / 2 + WALL_T / 2),
    at(boxFt(L, h, WALL_T), 0, base + h / 2, W / 2 - WALL_T / 2),
    at(boxFt(WALL_T, h, W), -L / 2 + WALL_T / 2, base + h / 2, 0),
    at(boxFt(WALL_T, h, W), L / 2 - WALL_T / 2, base + h / 2, 0),
  ]);
}

/** Dark stone band course between the buff ground storey and the red brick above, plus the cornice. */
export function buildTrim() {
  const ring = (y: number, h: number, out: number) => [
    at(boxFt(L + out * 2, h, WALL_T + out), 0, y, -W / 2 + WALL_T / 2 - out / 2),
    at(boxFt(L + out * 2, h, WALL_T + out), 0, y, W / 2 - WALL_T / 2 + out / 2),
    at(boxFt(WALL_T + out, h, W), -L / 2 + WALL_T / 2 - out / 2, y, 0),
    at(boxFt(WALL_T + out, h, W), L / 2 - WALL_T / 2 + out / 2, y, 0),
  ];
  return { band: merge(ring(storeyBase(1) - 0.35, 0.7, 0.35)), cornice: merge(ring(ROOF_FT + 0.6, 0.6, 0.4)) };
}

export function buildRoof() {
  const parapet = 1.4;
  return merge([
    at(boxFt(L - 0.2, 0.8, W - 0.2), 0, ROOF_FT - 0.4, 0),
    at(boxFt(L, parapet, WALL_T), 0, ROOF_FT + parapet / 2, -W / 2 + WALL_T / 2),
    at(boxFt(L, parapet, WALL_T), 0, ROOF_FT + parapet / 2, W / 2 - WALL_T / 2),
    at(boxFt(WALL_T, parapet, W), -L / 2 + WALL_T / 2, ROOF_FT + parapet / 2, 0),
    at(boxFt(WALL_T, parapet, W), L / 2 - WALL_T / 2, ROOF_FT + parapet / 2, 0),
  ]);
}

/** The stair/elevator tower rising above the roof at the NW end, parking-lot side. */
export function buildTowerTop() {
  const [x0, y0, x1, y1] = TOWER.rect;
  const h = TOWER.topFt - ROOF_FT;
  return at(boxFt(x1 - x0, h, y1 - y0), wx((x0 + x1) / 2), ROOF_FT + h / 2, wz((y0 + y1) / 2));
}

export function buildTowerCap() {
  const [x0, y0, x1, y1] = TOWER.rect;
  return at(boxFt(x1 - x0 + 0.8, 0.6, y1 - y0 + 0.8), wx((x0 + x1) / 2), TOWER.topFt + 0.3, wz((y0 + y1) / 2));
}

/** Black steel fire escape on the parking-lot facade. */
export function buildFireEscape() {
  const [x0, y0, x1] = FIRE_ESCAPE;
  const depth = -y0;
  const zOut = wz(0) - depth;
  const zMid = wz(0) - depth / 2;
  const parts: THREE.BufferGeometry[] = [];
  const width = x1 - x0;
  const cx = wx((x0 + x1) / 2);
  const levels = [1, 2, 3].map((s) => storeyBase(s));
  for (const y of levels) {
    parts.push(at(boxFt(width, 0.35, depth), cx, y, zMid)); // landing
    parts.push(at(boxFt(width, 0.15, 0.15), cx, y + 3.5, zOut)); // top rail
    parts.push(at(boxFt(width, 0.12, 0.12), cx, y + 1.8, zOut)); // mid rail
    for (let x = x0; x <= x1 + 0.01; x += 2.5) parts.push(at(boxFt(0.08, 3.5, 0.08), wx(x), y + 1.75, zOut));
  }
  // zig-zag flights between landings
  const flight = (fromY: number, toY: number, leftToRight: boolean) => {
    const run = width * 0.55;
    const rise = toY - fromY;
    const len = Math.hypot(run, rise);
    const g = boxFt(len, 0.3, depth * 0.45);
    g.rotateZ((leftToRight ? 1 : -1) * Math.atan2(rise, run));
    const xStart = leftToRight ? x0 + width * 0.12 : x1 - width * 0.12;
    const xMid = xStart + (leftToRight ? run : -run) / 2;
    parts.push(at(g, wx(xMid), (fromY + toY) / 2, zOut + depth * 0.25));
  };
  flight(0, levels[0], true);
  flight(levels[0], levels[1], false);
  flight(levels[1], levels[2], true);
  for (const x of [x0 + 0.3, x1 - 0.3]) parts.push(at(boxFt(0.35, levels[2] + 3.5, 0.35), wx(x), (levels[2] + 3.5) / 2, zOut));
  return merge(parts);
}

/** Raised patio with its black iron fence (returns slab and fence separately) and the hedge row. */
export function buildPatio() {
  const [x0, y0, x1, y1] = PATIO;
  const slabH = 1.6;
  const slab = at(boxFt(x1 - x0, slabH, y1 - y0), wx((x0 + x1) / 2), slabH / 2, wz((y0 + y1) / 2));
  const fence: THREE.BufferGeometry[] = [];
  const fenceH = 3.6;
  const run = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / 0.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      fence.push(at(boxFt(0.07, fenceH, 0.07), ax + (bx - ax) * t, slabH + fenceH / 2, az + (bz - az) * t));
    }
    const rail = (y: number) => {
      const g = boxFt(len, 0.12, 0.12);
      g.rotateY(-Math.atan2(bz - az, bx - ax));
      fence.push(at(g, (ax + bx) / 2, y, (az + bz) / 2));
    };
    rail(slabH + 0.3);
    rail(slabH + fenceH - 0.1);
  };
  run(wx(x0), wz(y0), wx(x1), wz(y0));
  run(wx(x1), wz(y0), wx(x1), wz(y1));
  const hedges: THREE.BufferGeometry[] = [];
  for (let x = x0 + 1.5; x < x1 + 10; x += 2.6) hedges.push(at(new THREE.IcosahedronGeometry(1.5, 1).scale(1, 0.8, 1), wx(x), 1.1, wz(y0) - 1.8));
  return { slab, fence: merge(fence), hedges: merge(hedges) };
}

/** Black gooseneck barn lamps over the ground-storey windows and doors of the parking-lot facade. */
export function buildLamps() {
  const parts: THREE.BufferGeometry[] = [];
  const y = 11.8;
  const z = wz(0);
  for (const o of FACADE_OPENINGS.ne[0]) {
    if (o.at > FIRE_ESCAPE[0] - 2) continue; // none behind the fire escape
    const x = wx(o.at);
    parts.push(at(boxFt(0.5, 0.5, 0.15), x, y, z - 0.1)); // wall plate
    parts.push(at(boxFt(0.12, 0.12, 1.4), x, y, z - 0.8)); // arm
    parts.push(at(new THREE.CylinderGeometry(0.15, 0.75, 0.55, 12, 1, true), x, y - 0.35, z - 1.45)); // shade
  }
  return merge(parts);
}

/** Ring monogram on the NE face of the tower: two interlocking rings, stacked. */
export function buildMonogram() {
  const [x0, , x1] = TOWER.rect;
  const cx = wx((x0 + x1) / 2);
  const z = wz(0) - 0.25;
  const y = TOWER.topFt - 6.5;
  return merge([at(new THREE.TorusGeometry(2.4, 0.16, 8, 48), cx, y + 1.9, z), at(new THREE.TorusGeometry(2.4, 0.16, 8, 48), cx, y - 1.9, z)]);
}

/* ---------------------------------------------------------- surroundings */

type Surroundings = {
  north: [number, number];
  buildings: { p: [number, number][]; lv?: number }[];
  roads: { w: number; p: [number, number][]; n?: string }[];
  parking: [number, number][][];
  river: [number, number][][];
};
const site = surroundings as unknown as Surroundings;
export const NORTH = new THREE.Vector3(site.north[0], 0, site.north[1]).normalize();

const NEIGHBOUR_TONES = ["#a07a68", "#ad8f78", "#968070", "#bdae98", "#aaa194", "#c5baa8", "#8f7568"].map((c) => new THREE.Color(c));

/** Simplified neighbouring buildings, extruded from OpenStreetMap footprints, with per-building colour. */
export function buildNeighbours() {
  const parts: THREE.BufferGeometry[] = [];
  site.buildings.forEach((b, i) => {
    const shape = new THREE.Shape(b.p.map(([x, z]) => new THREE.Vector2(x, -z)));
    const levels = b.lv ?? 1 + ((i * 7) % 3);
    const h = levels * 12 + ((i * 13) % 4);
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    const c = NEIGHBOUR_TONES[(i * 5) % NEIGHBOUR_TONES.length];
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < colors.length; k += 3) colors.set([c.r, c.g, c.b], k);
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    parts.push(g);
  });
  return merge(parts);
}

/** Flat ribbon along a polyline, with round joints. */
function ribbon(points: [number, number][], width: number, y: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.01) continue;
    const g = new THREE.PlaneGeometry(len, width);
    g.rotateX(-Math.PI / 2);
    g.rotateY(-Math.atan2(bz - az, bx - ax));
    parts.push(at(g, (ax + bx) / 2, y, (az + bz) / 2));
  }
  for (const [x, z] of points) parts.push(at(new THREE.CircleGeometry(width / 2, 12).rotateX(-Math.PI / 2), x, y, z));
  return parts;
}

export function buildRoads() {
  return merge(site.roads.flatMap((r) => ribbon(r.p, r.w, 0.06)));
}

export function buildRiver() {
  return merge(site.river.flatMap((r) => ribbon(r, 170, 0.03)));
}

export function buildParking() {
  const [x0, y0, x1, y1] = PARKING_LOT;
  const lot = new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateX(-Math.PI / 2);
  const uv = lot.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0), uv.getY(i) * (y1 - y0));
  const stripes: THREE.BufferGeometry[] = [];
  for (let x = x0 + 30; x < x1 - 4; x += 9) stripes.push(at(new THREE.PlaneGeometry(0.4, 17).rotateX(-Math.PI / 2), wx(x), 0.11, wz(y0 + 9)));
  return { lot: at(lot, wx((x0 + x1) / 2), 0.08, wz((y0 + y1) / 2)), stripes: merge(stripes) };
}

/* ------------------------------------------------------------- interiors */

const PARTITION_FT = 8;

export type FloorGeometry = {
  slab: THREE.BufferGeometry;
  partitions: THREE.BufferGeometry;
  shafts: THREE.BufferGeometry;
  counters: THREE.BufferGeometry;
  counterTops: THREE.BufferGeometry;
  stairs: THREE.BufferGeometry;
  columns: THREE.BufferGeometry;
  chandeliers: THREE.BufferGeometry;
};

export function buildFloor(floor: Floor): FloorGeometry {
  const e = floor.elevationFt;
  const slab = new THREE.PlaneGeometry(L - WALL_T, W - WALL_T).rotateX(-Math.PI / 2);
  const uv = slab.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i) * W);
  at(slab, 0, e + 0.06, 0);

  const partitions = floor.walls.map(([a, b]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.5;
    const g = boxFt(len, PARTITION_FT, 0.5);
    g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0]));
    return at(g, wx((a[0] + b[0]) / 2), e + PARTITION_FT / 2, wz((a[1] + b[1]) / 2));
  });

  const rectBox = ([x0, y0, x1, y1]: Rect, h: number, y = e) =>
    at(boxFt(Math.abs(x1 - x0), h, Math.abs(y1 - y0)), wx((x0 + x1) / 2), y + h / 2, wz((y0 + y1) / 2));

  const shafts = floor.shafts.map((r) => rectBox(r, floor.ceilingFt));
  const counters = floor.counters.map((r) => rectBox(r, 3.4));
  const counterTops = floor.counters.map(([x0, y0, x1, y1]) => rectBox([x0 - 0.2, y0 - 0.2, x1 + 0.2, y1 + 0.2], 0.25, e + 3.4));

  const stairs: THREE.BufferGeometry[] = [];
  for (const [x0, y0, x1, y1] of floor.stairs) {
    const alongX = x1 - x0 >= y1 - y0;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const h = ((i + 1) / n) * 7;
      const r: Rect = alongX ? [x0 + (x1 - x0) * t0, y0, x0 + (x1 - x0) * (t0 + 1 / n), (y0 + y1) / 2] : [x0, y0 + (y1 - y0) * t0, (x0 + x1) / 2, y0 + (y1 - y0) * (t0 + 1 / n)];
      stairs.push(rectBox(r, h));
    }
  }

  // White timber columns with bolster capitals.
  const columns = floor.columns.flatMap(([x, y]) => [
    at(boxFt(1.05, floor.ceilingFt, 1.05), wx(x), e + floor.ceilingFt / 2, wz(y)),
    at(boxFt(1.35, 0.5, 1.35), wx(x), e + 2.2, wz(y)),
    at(boxFt(2.6, 0.7, 1.3), wx(x), e + floor.ceilingFt - 0.35, wz(y)),
  ]);

  // Timber girders resting on the capitals, along each row of columns (the ceiling itself is cut away).
  const girders: THREE.BufferGeometry[] = [];
  const rows = new Map<number, number[]>();
  for (const [x, y] of floor.columns) rows.set(y, [...(rows.get(y) ?? []), x]);
  for (const [y, xsRow] of rows) {
    const sorted = [...xsRow].sort((a, b) => a - b);
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i + 1] - sorted[i] > 20) continue; // a missing column: don't span the gap
      girders.push(at(boxFt(sorted[i + 1] - sorted[i], 1.1, 0.9), wx((sorted[i] + sorted[i + 1]) / 2), e + floor.ceilingFt - 0.25, wz(y)));
    }
  }

  // Wagon-wheel chandeliers in alternate column bays of the main hall.
  const hall = floor.rooms.find((r) => r.capacity) ?? floor.rooms[0];
  const xs = [...new Set(floor.columns.map((c) => c[0]))].sort((a, b) => a - b);
  const ys = [...new Set(floor.columns.map((c) => c[1]))].sort((a, b) => a - b);
  const chandeliers: THREE.BufferGeometry[] = [];
  const hang = floor.ceilingFt - 3.2;
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = -1; j < ys.length; j++) {
      if ((i + j) % 2 !== 0) continue;
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = j < 0 ? ys[0] / 2 : j === ys.length - 1 ? (ys[j] + W) / 2 : (ys[j] + ys[j + 1]) / 2;
      if (!pointInPolygon([cx, cy], hall.polygon) || !pointInPolygon([cx - 3, cy - 3], hall.polygon) || !pointInPolygon([cx + 3, cy + 3], hall.polygon)) continue;
      const X = wx(cx);
      const Z = wz(cy);
      chandeliers.push(at(new THREE.TorusGeometry(1.7, 0.07, 6, 28).rotateX(Math.PI / 2), X, e + hang, Z));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        chandeliers.push(at(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 5), X + Math.cos(a) * 1.7, e + hang + 0.25, Z + Math.sin(a) * 1.7));
      }
      chandeliers.push(at(new THREE.CylinderGeometry(0.035, 0.035, 3.2, 4), X, e + hang + 1.6, Z));
    }

  return {
    slab,
    partitions: merge(partitions),
    shafts: merge(shafts),
    counters: merge(counters),
    counterTops: merge(counterTops),
    stairs: merge(stairs),
    columns: merge([...columns, ...girders]),
    chandeliers: chandeliers.length ? merge(chandeliers) : new THREE.BufferGeometry(),
  };
}

/** Flat room outline for hit-testing and highlighting, a little above the floor. */
export function roomGeometry(polygon: readonly Pt[], elevation: number) {
  const shape = new THREE.Shape(polygon.map(([x, y]) => new THREE.Vector2(wx(x), -wz(y))));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, elevation + 0.12, 0);
}

/** Box around the whole building, for "tap the building to go inside". */
export const BUILDING_BOUNDS = new THREE.Box3(new THREE.Vector3(-L / 2, 0, -W / 2), new THREE.Vector3(L / 2, TOWER.topFt, W / 2));
