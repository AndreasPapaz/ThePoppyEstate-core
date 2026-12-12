import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pointInPolygon } from "@/lib/tourGeometry";
import { allRooms, BUILDING_LENGTH_FT, BUILDING_WIDTH_FT, floors, TOWER } from "./tourSpace";

const EPS = 0.6; // ft: allows for wall thickness where a traced edge sits on the outer wall line

describe("tour space floor plans", () => {
  it("has the expected footprint (~146 x ~73 ft, about 10,000 sqft per floor)", () => {
    expect(BUILDING_LENGTH_FT).toBe(146);
    expect(BUILDING_WIDTH_FT).toBeGreaterThan(70);
    expect(BUILDING_WIDTH_FT).toBeLessThan(76);
    expect(BUILDING_LENGTH_FT * BUILDING_WIDTH_FT).toBeGreaterThan(10_000);
    expect(TOWER.rect[2]).toBeGreaterThan(15);
  });

  for (const floor of floors) {
    describe(floor.label, () => {
      it("keeps every room, wall, column and stair inside the outline", () => {
        const inside = ([x, y]: [number, number]) =>
          x >= -EPS && x <= BUILDING_LENGTH_FT + EPS && y >= -EPS && y <= BUILDING_WIDTH_FT + EPS;
        for (const room of floor.rooms) for (const p of room.polygon) expect(inside(p), `${room.id} ${p}`).toBe(true);
        for (const [a, b] of floor.walls) expect(inside(a) && inside(b)).toBe(true);
        for (const c of floor.columns) expect(inside(c)).toBe(true);
        for (const [x0, y0, x1, y1] of [...floor.stairs, ...floor.shafts, ...floor.counters])
          expect(inside([x0, y0]) && inside([x1, y1])).toBe(true);
      });

      it("has rooms that do not overlap", () => {
        // Sample the footprint on a 1 ft grid (offset half a foot so shared edges don't count).
        for (let x = 0.5; x < BUILDING_LENGTH_FT; x += 1) {
          for (let y = 0.5; y < BUILDING_WIDTH_FT; y += 1) {
            const hits = floor.rooms.filter((r) => pointInPolygon([x, y], r.polygon)).map((r) => r.id);
            expect(hits.length, `(${x}, ${y}) is in ${hits.join(" + ")}`).toBeLessThanOrEqual(1);
          }
        }
      });

      it("has a main hall covering most of the floor", () => {
        const hall = floor.rooms.find((r) => r.capacity?.seated);
        expect(hall).toBeDefined();
        let n = 0;
        for (let x = 0.5; x < BUILDING_LENGTH_FT; x += 1)
          for (let y = 0.5; y < BUILDING_WIDTH_FT; y += 1) if (pointInPolygon([x, y], hall!.polygon)) n++;
        expect(n).toBeGreaterThan(6_000);
      });

      it("has a regular column grid (~16 ft bays)", () => {
        const xs = [...new Set(floor.columns.map((c) => c[0]))].sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++) expect(Math.abs(xs[i] - xs[i - 1] - 16)).toBeLessThan(0.8);
      });
    });
  }

  it("names every room the spec lists", () => {
    const names = (id: string) => floors.find((f) => f.id === id)!.rooms.map((r) => r.name);
    expect(names("1f")).toEqual(
      expect.arrayContaining(["Main Hall", "Bar", "Kitchen", "Bridal Suite", "Lounge", "Coat Check", "Patio Entry", "Women's Restroom", "Men's Restroom"]),
    );
    expect(names("2f")).toEqual(
      expect.arrayContaining(["Celebration Hall", "Kitchen & Pantry", "Bar", "Groom's Suite", "Women's Restroom", "Men's Restroom"]),
    );
  });
});

describe("tour space room content", () => {
  it("uses unique room ids", () => {
    const ids = allRooms.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("points every photo and plan image at a file under public/", () => {
    const srcs = [...allRooms.flatMap((r) => r.photos.map((p) => p.src)), ...floors.map((f) => f.planImage.src)];
    for (const src of srcs) expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
  });

  it("gives every photo alt text and every room a description", () => {
    for (const room of allRooms) {
      expect(room.description.length, room.id).toBeGreaterThan(10);
      for (const p of room.photos) expect(p.alt.length, p.src).toBeGreaterThan(10);
    }
  });

  it("features at least one room per floor, with the halls carrying capacity", () => {
    for (const floor of floors) expect(floor.rooms.some((r) => r.featured)).toBe(true);
    expect(allRooms.filter((r) => r.capacity).map((r) => r.id)).toEqual(["main-hall", "celebration-hall"]);
  });
});
