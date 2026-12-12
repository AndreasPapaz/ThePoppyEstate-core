import * as THREE from "three";

/**
 * Materials are painted on small canvases at runtime instead of downloaded, which keeps
 * the tour's download small. Every texture is ≤512 px and repeats in world units (feet).
 */

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvas(size = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")!] as const;
}

function finish(c: HTMLCanvasElement, repeatFt: number, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // UVs are in feet, so one texture tile covers `repeatFt` feet.
  t.repeat.set(1 / repeatFt, 1 / repeatFt);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const hsl = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`;

/** Running-bond brick. One tile = 4 ft square (≈ 18 courses). */
export function brickTexture(kind: "red" | "buff" | "white" | "black", seed = 1) {
  const [c, g] = canvas(512);
  const rnd = seeded(seed);
  const base = { red: [14, 42, 30], buff: [28, 38, 56], white: [40, 12, 92], black: [200, 6, 16] }[kind];
  const mortar = { red: "#9c8a7a", buff: "#c9bba5", white: "#e9e6df", black: "#2a2c2e" }[kind];
  g.fillStyle = mortar;
  g.fillRect(0, 0, 512, 512);
  const rows = 18;
  const h = 512 / rows;
  const w = h * 2.9;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w / 2);
    for (let x = -w; x < 512 + w; x += w) {
      const v = (rnd() - 0.5) * (kind === "white" ? 4 : 12);
      const sv = (rnd() - 0.5) * 10;
      g.fillStyle = hsl(base[0] + (rnd() - 0.5) * 8, Math.max(0, base[1] + sv), Math.min(98, base[2] + v));
      g.fillRect(x + off + 1.5, r * h + 1.5, w - 3, h - 3);
    }
  }
  // soot / weathering streaks
  if (kind === "red" || kind === "buff") {
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(30,20,15,${rnd() * 0.06})`;
      g.fillRect(rnd() * 512, 0, 6 + rnd() * 30, 512);
    }
  }
  return finish(c, 4);
}

/** Smooth plaster/paint (for shafts, counters fronts). */
export function plainTexture(color: string, noise = 6, seed = 3) {
  const [c, g] = canvas(128);
  const rnd = seeded(seed);
  g.fillStyle = color;
  g.fillRect(0, 0, 128, 128);
  const img = g.getImageData(0, 0, 128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * noise;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  return finish(c, 6);
}

/** Polished, stained concrete with saw-cut joints every 10 ft. */
export function concreteTexture() {
  const [c, g] = canvas(512);
  const rnd = seeded(7);
  const grd = g.createLinearGradient(0, 0, 512, 512);
  grd.addColorStop(0, "#6d6157");
  grd.addColorStop(0.5, "#5e534b");
  grd.addColorStop(1, "#6a5e55");
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? "255,240,220" : "20,15,10"},${rnd() * 0.05})`;
    g.beginPath();
    g.arc(rnd() * 512, rnd() * 512, 8 + rnd() * 50, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = "rgba(25,20,18,0.55)";
  g.lineWidth = 2;
  g.strokeRect(0, 0, 512, 512);
  return finish(c, 10);
}

/** Old hardwood strip flooring; one tile = 8 ft. */
export function hardwoodTexture() {
  const [c, g] = canvas(512);
  const rnd = seeded(11);
  const boards = 32; // 3 in boards
  const bh = 512 / boards;
  for (let b = 0; b < boards; b++) {
    let x = -rnd() * 200;
    while (x < 512) {
      const len = 120 + rnd() * 260;
      g.fillStyle = hsl(24 + rnd() * 10, 38 + rnd() * 14, 30 + rnd() * 14);
      g.fillRect(x, b * bh, len, bh);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = `rgba(20,10,5,${0.05 + rnd() * 0.08})`;
        g.fillRect(x, b * bh + rnd() * bh, len, 0.8);
      }
      g.fillStyle = "rgba(15,8,4,0.6)";
      g.fillRect(x, b * bh, 1.2, bh);
      x += len;
    }
    g.fillStyle = "rgba(15,8,4,0.55)";
    g.fillRect(0, b * bh, 512, 1);
  }
  return finish(c, 8);
}

/** Asphalt/concrete paving with light grain. */
export function pavingTexture(color: string, seed = 5) {
  const [c, g] = canvas(256);
  const rnd = seeded(seed);
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? "255,255,255" : "0,0,0"},${rnd() * 0.08})`;
    g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
  }
  return finish(c, 20);
}

/**
 * Faded painted ghost sign for the NW end wall. Returns a transparent texture to lay over the brick.
 * `aspect` is width / height of the plane it will cover.
 */
export function ghostSignTexture(lines: readonly string[], aspect: number) {
  const W = 1024;
  const H = Math.round(W / aspect);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const rnd = seeded(13);
  const rowH = H / lines.length;
  g.textAlign = "center";
  g.textBaseline = "middle";
  lines.forEach((line, i) => {
    const y = rowH * (i + 0.5);
    // painted band behind each line
    g.fillStyle = "rgba(245,240,225,0.04)";
    g.fillRect(W * 0.02, y - rowH * 0.36, W * 0.96, rowH * 0.72);
    let size = rowH * 0.42;
    g.font = `600 ${size}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
    while (g.measureText(line).width > W * 0.92 && size > 8) {
      size -= 2;
      g.font = `600 ${size}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
    }
    g.fillStyle = "rgba(240,234,220,0.5)";
    g.fillText(line, W / 2, y);
  });
  // fade: knock out random flecks so it reads as weathered paint
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.6})`;
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 4, 1 + rnd() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The "IH" roundel painted near the top of the tower. */
export function roundelTexture() {
  const [c, g] = canvas(256);
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(245,240,228,0.55)";
  g.lineWidth = 14;
  g.beginPath();
  g.arc(128, 128, 104, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "rgba(245,240,228,0.55)";
  g.font = '700 120px "Arial Narrow", Arial, sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("IH", 128, 136);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
