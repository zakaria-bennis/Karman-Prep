// The Reading and Writing book's binding, drawn in code: mottled leather, gilt tooling (a double rule,
// a blind-tooled panel, corner fleurons, the title and the Karman fox in a medallion) and a spine
// with raised bands. Each face is four canvases from one drawing: the colour, the press of the tools
// (a bump map), and where the gold lies (metalness and roughness).
import * as THREE from "three";

export type Face = "front" | "back" | "spine";

/* the fox's head from the Karman coin (Coin.tsx), in its own units: about 80 wide and 88 tall */
const FOX = "M-34 -80L-8 -56L0 -58L8 -56L34 -80L30 -42L40 -32L30 0L0 8L-30 0L-40 -32L-30 -42Z";
const FOX_FACE = "M-16 -14L0 -24L16 -14L0 8Z";
const FOX_BROW = "M-40 -32L0 -26L40 -32";

const LEATHER = [106, 46, 32];
/** The cover's canvas is 1072 tall; the medallion's centre sits this far down it. */
export const MEDALLION_FROM_TOP = 640 / 1072;
const MEDALLION_Y = 640;
const GOLD = [222, 176, 92];

type Pen = CanvasRenderingContext2D;

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}

/** Letters set one by one, so the spacing is the same in every browser. */
function spaced(g: Pen, text: string, x: number, y: number, gap: number) {
  const widths = [...text].map((ch) => g.measureText(ch).width);
  let at = x - (widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  [...text].forEach((ch, i) => {
    g.fillText(ch, at, y);
    at += widths[i] + gap;
  });
}

function diamond(g: Pen, x: number, y: number, r: number) {
  g.beginPath();
  g.moveTo(x, y - r);
  g.lineTo(x + r * 0.62, y);
  g.lineTo(x, y + r);
  g.lineTo(x - r * 0.62, y);
  g.closePath();
  g.fill();
}

/** A small fleuron at a panel corner: a diamond with a dot along each edge. */
function fleuron(g: Pen, x: number, y: number, dx: number, dy: number) {
  diamond(g, x, y, 15);
  for (const k of [1, 2]) {
    g.beginPath();
    g.arc(x + dx * (20 + k * 12), y, 3.4 - k * 0.6, 0, Math.PI * 2);
    g.arc(x, y + dy * (24 + k * 12), 3.4 - k * 0.6, 0, Math.PI * 2);
    g.fill();
  }
}

/** A wreath of small leaves along an arc, for the medallion. */
function wreath(g: Pen, cx: number, cy: number, r: number, side: number) {
  for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 + side * (0.35 + i * 0.27);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    g.save();
    g.translate(x, y);
    g.rotate(a + (side * Math.PI) / 2 + side * 0.5);
    g.beginPath();
    g.ellipse(0, 0, 5.5, 13, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

/** Everything in gold, drawn white on black. */
function gilt(g: Pen, face: Face, w: number, h: number) {
  g.fillStyle = g.strokeStyle = "#fff";
  if (face === "spine") {
    // raised bands, each a pair of gilt rules, and the title between the second and the third
    const bands = [0.12, 0.3, 0.7, 0.88].map((k) => k * h);
    bands.forEach((y) => {
      g.fillRect(10, y - 9, w - 20, 3);
      g.fillRect(10, y + 6, w - 20, 3);
    });
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(Math.PI / 2);
    g.textBaseline = "middle";
    // as large as fits between the second band and the third
    let size = 34;
    const room = h * 0.38;
    const title = "A GUIDE TO LITERATURE";
    do {
      g.font = `600 ${size}px Georgia, 'Times New Roman', serif`;
      size -= 1;
    } while (g.measureText(title).width + 3 * (title.length - 1) > room && size > 12);
    spaced(g, title, 0, 2, 3);
    g.restore();
    for (const k of [0.21, 0.79]) diamond(g, w / 2, k * h, 14);
    return;
  }
  g.lineWidth = 6;
  g.strokeRect(30, 30, w - 60, h - 60);
  g.lineWidth = 2;
  g.strokeRect(44, 44, w - 88, h - 88);
  g.lineWidth = 1.6;
  g.strokeRect(92, 92, w - 184, h - 184);
  for (const [x, y, dx, dy] of [
    [92, 92, 1, 1],
    [w - 92, 92, -1, 1],
    [92, h - 92, 1, -1],
    [w - 92, h - 92, -1, -1],
  ])
    fleuron(g, x, y, dx, dy);
  if (face === "back") {
    diamond(g, w / 2, h / 2, 26);
    return;
  }
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  // the title (founder, 2026-12-19: "A Guide to Literature")
  g.font = "italic 46px Georgia, 'Times New Roman', serif";
  spaced(g, "A Guide to", w / 2, 262, 2);
  g.font = "600 60px Georgia, 'Times New Roman', serif";
  spaced(g, "LITERATURE", w / 2, 346, 8);
  g.fillRect(w / 2 - 150, 392, 120, 2);
  g.fillRect(w / 2 + 30, 392, 120, 2);
  diamond(g, w / 2, 393, 11);
  // the medallion: two rings, a wreath, and the fox
  const cy = MEDALLION_Y;
  g.lineWidth = 6;
  g.beginPath();
  g.arc(w / 2, cy, 160, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(w / 2, cy, 144, 0, Math.PI * 2);
  g.stroke();
  wreath(g, w / 2, cy, 118, 1);
  wreath(g, w / 2, cy, 118, -1);
  g.save();
  g.translate(w / 2, cy + 34);
  g.scale(1.25, 1.25);
  g.fill(new Path2D(FOX));
  g.restore();
  g.font = "600 28px Georgia, 'Times New Roman', serif";
  spaced(g, "KARMAN", w / 2, h - 132, 14);
}

/** What is pressed in without gold (blind tooling), drawn white on black. */
function blind(g: Pen, face: Face, w: number, h: number) {
  g.fillStyle = g.strokeStyle = "#fff";
  if (face === "spine") return;
  g.lineWidth = 5;
  g.strokeRect(74, 74, w - 148, h - 148);
  if (face === "front") {
    // the fox's face is pressed into the gold
    g.save();
    g.translate(w / 2, MEDALLION_Y + 34);
    g.scale(1.25, 1.25);
    g.lineWidth = 2.4;
    g.stroke(new Path2D(FOX_FACE));
    g.stroke(new Path2D(FOX_BROW));
    g.beginPath();
    g.ellipse(-15, -28, 4.5, 5, 0, 0, Math.PI * 2);
    g.ellipse(15, -28, 4.5, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

export interface Binding {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  /** G is roughness and B is metalness, as three.js reads them. */
  orm: THREE.CanvasTexture;
}

export function binding(face: Face, seed = 7): Binding {
  const w = face === "spine" ? 160 : 800;
  const h = 1072;
  const mask = canvas(w, h);
  mask.g.fillStyle = "#000";
  mask.g.fillRect(0, 0, w, h);
  gilt(mask.g, face, w, h);
  const press = canvas(w, h);
  press.g.fillStyle = "#000";
  press.g.fillRect(0, 0, w, h);
  blind(press.g, face, w, h);
  const goldPx = mask.g.getImageData(0, 0, w, h).data;
  const blindPx = press.g.getImageData(0, 0, w, h).data;

  // the leather: soft mottling, then a fine grain, darker towards the worn edges
  const skin = canvas(w, h);
  skin.g.fillStyle = `rgb(${LEATHER.join(",")})`;
  skin.g.fillRect(0, 0, w, h);
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 220; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 20 + rnd() * 90;
    const light = rnd() > 0.5;
    const grad = skin.g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, light ? "rgba(150, 78, 52, 0.16)" : "rgba(52, 20, 12, 0.18)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    skin.g.fillStyle = grad;
    skin.g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const wear = skin.g.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.3,
    w / 2,
    h / 2,
    h * 0.72
  );
  wear.addColorStop(0, "rgba(0, 0, 0, 0)");
  wear.addColorStop(1, "rgba(30, 10, 4, 0.4)");
  skin.g.fillStyle = wear;
  skin.g.fillRect(0, 0, w, h);

  const colour = skin.g.getImageData(0, 0, w, h);
  const bump = new ImageData(w, h);
  const orm = new ImageData(w, h);
  const c = colour.data;
  /* written a number at a time: a small list for each of the 860,000 points took most of a second on a phone */
  const bumps = bump.data;
  const shine = orm.data;
  for (let i = 0; i < c.length; i += 4) {
    const grain = rnd();
    const gold = goldPx[i] / 255;
    const pressed = blindPx[i] / 255;
    const px = (i / 4) % w;
    const py = Math.floor(i / 4 / w);
    // the gold catches more light towards its top left, and is rubbed thin here and there
    const sheen = 0.82 + 0.3 * (1 - (px / w + py / h) / 2);
    const rubbed = grain > 0.94 ? 0.75 : 1;
    const shade = 1 - pressed * 0.35 + (grain - 0.5) * 0.08;
    for (let k = 0; k < 3; k++) {
      const leather = c[i + k] * shade;
      c[i + k] = leather + (Math.min(255, GOLD[k] * sheen) - leather) * gold * rubbed;
    }
    const height = 150 + (grain - 0.5) * 46 - gold * 70 - pressed * 60;
    bumps[i] = bumps[i + 1] = bumps[i + 2] = height;
    bumps[i + 3] = 255;
    const rough = 170 - gold * 95 + (grain - 0.5) * 20;
    shine[i] = 255;
    shine[i + 1] = rough;
    shine[i + 2] = gold * 235 * rubbed;
    shine[i + 3] = 255;
  }
  skin.g.putImageData(colour, 0, 0);
  const b = canvas(w, h);
  b.g.putImageData(bump, 0, 0);
  const o = canvas(w, h);
  o.g.putImageData(orm, 0, 0);

  const tex = (el: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(el);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { map: tex(skin.c, true), bumpMap: tex(b.c, false), orm: tex(o.c, false) };
}

/** A leather material dressed in one face's binding. */
export function boundLeather(face: Face, clippingPlanes: THREE.Plane[], seed?: number) {
  const { map, bumpMap, orm } = binding(face, seed);
  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: 2.2,
    roughnessMap: orm,
    metalnessMap: orm,
    roughness: 1,
    metalness: 1,
    clearcoat: 0.25,
    clearcoatRoughness: 0.6,
    clippingPlanes,
  });
}
