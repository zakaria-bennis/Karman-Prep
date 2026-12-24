// What the Math half's orrery is made of (orrery.ts), all drawn here: brass rings with their degrees and radians
// engraved, five small worlds, and the soft lights.
import * as THREE from "three";

export const TAU = Math.PI * 2;

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const texture = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** A ring's engraving, laid along its whole length: a tick a degree, longer at 5 and 10, and a name every 30. */
export function engraving(names: string[], tall = 96) {
  const [c, g] = canvas(4096, tall);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 4096, tall);
  // the wear of a hundred years: faint scratches along the turn
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(90, 58, 20, ${0.03 + ((i * 13) % 7) * 0.012})`;
    g.fillRect((i * 811) % 4096, (i * 37) % tall, 200 + ((i * 53) % 500), 1);
  }
  g.fillStyle = "#4a2c0c";
  g.fillRect(0, 4, 4096, 3);
  g.fillRect(0, tall - 7, 4096, 3);
  for (let d = 0; d < 360; d++) {
    const x = (d / 360) * 4096;
    const long = d % 10 === 0 ? 0.34 : d % 5 === 0 ? 0.25 : 0.15;
    g.fillRect(x - (d % 10 ? 0.9 : 1.6), 7, d % 10 ? 1.8 : 3.2, tall * long);
  }
  g.font = `600 ${tall * 0.44}px Georgia, serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  names.forEach((name, i) => g.fillText(name, ((i + 0.5) / names.length) * 4096, tall * 0.68));
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
export const RADIANS = [
  "π/6",
  "π/3",
  "π/2",
  "2π/3",
  "5π/6",
  "π",
  "7π/6",
  "4π/3",
  "3π/2",
  "5π/3",
  "11π/6",
  "2π",
];
export const DEGREES = [
  "30",
  "60",
  "90",
  "120",
  "150",
  "180",
  "210",
  "240",
  "270",
  "300",
  "330",
  "360",
];

/** A flat ring: brass right through, its two faces engraved. */
export function flatRing(
  inner: number,
  outer: number,
  thick: number,
  body: THREE.Material,
  face: THREE.Material
) {
  const group = new THREE.Group();
  const h = thick / 2;
  const b = Math.min(thick, outer - inner) * 0.22;
  const outline = [
    [inner, -h + b],
    [inner + b, -h],
    [outer - b, -h],
    [outer, -h + b],
    [outer, h - b],
    [outer - b, h],
    [inner + b, h],
    [inner, h - b],
    [inner, -h + b],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  group.add(new THREE.Mesh(new THREE.LatheGeometry(outline, 160), body));
  for (const side of [1, -1]) {
    const geo = new THREE.RingGeometry(inner + b, outer - b, 160, 1);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    // the engraving runs round the ring instead of across it
    for (let i = 0; i < pos.count; i++) {
      const row = Math.floor(i / 161);
      uv.setXY(i, -(i % 161) / 160, row);
    }
    const mesh = new THREE.Mesh(geo, face);
    mesh.rotation.x = (-Math.PI / 2) * side;
    mesh.position.y = side * (h + 0.0006);
    group.add(mesh);
  }
  return group;
}

/** A band, as round a barrel, engraved outside and plain within. */
export function band(
  r: number,
  wide: number,
  thick: number,
  body: THREE.Material,
  face: THREE.Material
) {
  const group = new THREE.Group();
  const h = wide / 2;
  const outline = [
    [r - thick, -h],
    [r, -h],
    [r, h],
    [r - thick, h],
    [r - thick, -h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const shell = new THREE.LatheGeometry(outline, 160).toNonIndexed();
  shell.computeVertexNormals();
  group.add(
    new THREE.Mesh(shell, body),
    new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.001, r + 0.001, wide * 0.97, 160, 1, true),
      face
    )
  );
  return group;
}

/** Smooth noise that closes on itself left to right, so a world has no seam. */
function noise(seed: number) {
  const at = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const one = (x: number, y: number, wrap: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const m = (v: number) => ((v % wrap) + wrap) % wrap;
    const top = at(m(xi), yi) * (1 - sx) + at(m(xi + 1), yi) * sx;
    const low = at(m(xi), yi + 1) * (1 - sx) + at(m(xi + 1), yi + 1) * sx;
    return top * (1 - sy) + low * sy;
  };
  return (u: number, v: number, scale: number, turns = 5) => {
    let sum = 0;
    let part = 0.5;
    for (let i = 0, f = scale; i < turns; i++, f *= 2, part /= 2)
      sum += part * one(u * f * 2, v * f, f * 2);
    return sum;
  };
}

export type World = "giant" | "earth" | "moon" | "ember" | "ice";
type Rgb = [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
const step = (lo: number, hi: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/** One small world's face. */
export function worldFace(kind: World) {
  const w = 384;
  const h = 192;
  const [c, g] = canvas(w, h);
  const img = g.createImageData(w, h);
  const n = noise({ giant: 3, earth: 14, moon: 8, ember: 5, ice: 21 }[kind]);
  // craters: where, how wide
  const pits = Array.from({ length: 34 }, (_, i) => [
    (i * 0.618) % 1,
    0.12 + ((i * 0.377) % 0.76),
    0.012 + ((i * 0.271) % 1) ** 3 * 0.07,
  ]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      let col: Rgb;
      if (kind === "giant") {
        // belts that swirl into one another
        const swirl = n(u, v, 6) - 0.5;
        const belt = 0.5 + 0.5 * Math.sin((v + swirl * 0.085) * 46);
        const fine = n(u * 0.5, v * 9, 8);
        col = mix([176, 108, 66], [242, 214, 170], belt * 0.75 + fine * 0.35);
        const spot = Math.hypot((u - 0.62) * 2.2, (v - 0.62) * 1.6);
        col = mix(col, [188, 76, 44], 1 - step(0.05, 0.1, spot + swirl * 0.05));
      } else if (kind === "earth") {
        const land = n(u, v, 4, 6);
        col = mix([10, 44, 104], [28, 112, 160], step(0.38, 0.5, land));
        if (land > 0.51) col = mix([58, 116, 58], [176, 152, 96], step(0.53, 0.66, n(u, v, 9)));
        col = mix(col, [238, 246, 250], step(0.36, 0.43, Math.abs(v - 0.5) + (land - 0.5) * 0.12));
        col = mix(col, [255, 255, 255], step(0.52, 0.68, n(u + 0.3, v * 1.6, 6, 6)) * 0.85);
      } else {
        const rough = n(u, v, 7, 6);
        const base: Record<string, [Rgb, Rgb]> = {
          moon: [
            [112, 110, 116],
            [226, 220, 210],
          ],
          ember: [
            [112, 36, 20],
            [230, 128, 70],
          ],
          ice: [
            [70, 170, 178],
            [214, 250, 244],
          ],
        };
        col = mix(base[kind][0], base[kind][1], step(0.25, 0.75, rough));
        if (kind === "ice")
          col = mix(
            col,
            [255, 255, 255],
            step(0.5, 0.52, 0.5 + 0.5 * Math.sin((v + rough * 0.16) * 60)) * 0.22
          );
        else
          for (const [px, py, pr] of pits) {
            const du =
              Math.min(Math.abs(u - px), 1 - Math.abs(u - px)) * 2 * Math.sin(Math.PI * py);
            const d = Math.hypot(du, v - py) / pr;
            if (d < 1.25)
              col = mix(
                col,
                d < 0.85 ? base[kind][0] : [250, 238, 222],
                d < 0.85 ? 0.5 : 0.38 * (1 - Math.abs(d - 1) * 4)
              );
          }
      }
      img.data.set([...col, 255], (y * w + x) * 4);
    }
  g.putImageData(img, 0, 0);
  return texture(c);
}

/** The ringed world's rings, laid out from the inside to the outside. */
export function saturnRings() {
  const [c, g] = canvas(256, 4);
  for (let x = 0; x < 256; x++) {
    const t = x / 255;
    const gap = t > 0.62 && t < 0.69 ? 0.06 : 1;
    const a =
      (0.45 + 0.5 * Math.abs(Math.sin(t * 31 + Math.sin(t * 90)))) *
      gap *
      step(0, 0.06, t) *
      step(1, 0.94, t);
    g.fillStyle = `rgba(${236 - t * 40}, ${206 - t * 46}, ${158 - t * 40}, ${a})`;
    g.fillRect(x, 0, 1, 4);
  }
  return texture(c);
}

/** A round light with a soft edge. */
export function softLight(stops: [number, string][]) {
  const [c, g] = canvas(256, 256);
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([at, color]) => grad.addColorStop(at, color));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return texture(c);
}

/** A sign written in light. */
export function sign(text: string) {
  const [c, g] = canvas(192, 128);
  g.font = "italic 600 74px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(255, 186, 84, 1)";
  g.shadowBlur = 20;
  g.fillStyle = "#ffeec4";
  for (let i = 0; i < 3; i++) g.fillText(text, 96, 66);
  return texture(c);
}
