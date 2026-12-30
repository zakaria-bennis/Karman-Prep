// What hangs in the writing room behind the Contact page: letters with Karman's wax seal, and his portrait. His face
// is always the site's own drawing (Fox.tsx), put on the paper as it is. Used by scene.mjs.
import * as THREE from "three";

export const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export async function picture(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export function sheet(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")];
}

export function texture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** Fibers and soft mottling, as paper has. */
function fibers(g, w, h, { seed, dark, light, count, blot }) {
  const r = random(seed);
  for (let i = 0; i < 90; i++) {
    const [x, y, R] = [r() * w, r() * h, (0.05 + r() * 0.16) * w];
    const spot = g.createRadialGradient(x, y, 0, x, y, R);
    spot.addColorStop(0, r() < 0.5 ? dark : light);
    spot.addColorStop(1, "transparent");
    g.globalAlpha = blot;
    g.fillStyle = spot;
    g.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
  g.lineWidth = Math.max(0.6, w / 1200);
  for (let i = 0; i < count; i++) {
    const [x, y, a, l] = [r() * w, r() * h, r() * 6.3, ((4 + r() * 20) * w) / 1000];
    g.globalAlpha = 0.05 + r() * 0.12;
    g.strokeStyle = r() < 0.5 ? dark : light;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
      x + Math.cos(a + 0.6) * l * 1.7,
      y + Math.sin(a + 0.6) * l * 1.7
    );
    g.stroke();
  }
  g.globalAlpha = 1;
}

const PAPERS = [
  ["#f7ead0", "#ecdab6", "#fff6e2"],
  ["#f0d3b2", "#e2bf97", "#f8e3c8"],
  ["#dfe9e6", "#c8d8d5", "#eff6f3"],
];

/** The back of an envelope: four folds, the flap over them, and a wax seal with Karman on it. */
function envelope(fox, [paper, side, top]) {
  const [W, H] = [1200, 820];
  const [canvas, g] = sheet(W, H);
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  const fold = (points, fill, blur, dy) => {
    g.save();
    g.shadowColor = "rgba(80,45,15,.5)";
    g.shadowBlur = blur;
    g.shadowOffsetY = dy;
    g.fillStyle = fill;
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x * W, y * H);
    g.closePath();
    g.fill();
    g.restore();
  };
  fold([[0, 0], [0.5, 0.56], [0, 1]], side, 8, 0); // prettier-ignore
  fold([[1, 0], [0.5, 0.56], [1, 1]], side, 8, 0); // prettier-ignore
  fold([[0, 1], [0.47, 0.5], [0.53, 0.5], [1, 1]], paper, 14, -3); // prettier-ignore
  g.save();
  g.shadowColor = "rgba(70,38,12,.62)";
  g.shadowBlur = 26;
  g.shadowOffsetY = 9;
  const flap = g.createLinearGradient(0, 0, 0, H * 0.62);
  flap.addColorStop(0, top);
  flap.addColorStop(1, paper);
  g.fillStyle = flap;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(W * 0.455, H * 0.555);
  g.quadraticCurveTo(W * 0.5, H * 0.61, W * 0.545, H * 0.555);
  g.lineTo(W, 0);
  g.closePath();
  g.fill();
  g.restore();
  fibers(g, W, H, { seed: 11, dark: "#8a5a2a", light: "#ffffff", count: 1400, blot: 0.03 });
  // the wax was poured, so its edge is uneven, with a pressed ring
  const [X, Y, R] = [W * 0.5, H * 0.56, 186];
  const wax = (k) => {
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const uneven = k > 0.9 ? 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7 + 2) : 0;
      const q = R * k * (1 + uneven);
      g.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q);
    }
    g.closePath();
  };
  g.save();
  g.shadowColor = "rgba(50,20,5,.6)";
  g.shadowBlur = 18;
  g.shadowOffsetY = 8;
  const seal = g.createRadialGradient(X - 45, Y - 55, 10, X, Y, R * 1.1);
  seal.addColorStop(0, "#6fb0cb");
  seal.addColorStop(0.6, "#3f84a3");
  seal.addColorStop(1, "#2b647f");
  g.fillStyle = seal;
  wax(1);
  g.fill();
  g.restore();
  g.lineWidth = 7;
  g.strokeStyle = "rgba(20,60,82,.55)";
  wax(0.8);
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = "rgba(190,220,240,.45)";
  wax(0.835);
  g.stroke();
  g.drawImage(fox, X - 116, Y - 131, 232, 247);
  return texture(canvas);
}

/** A letter one unit wide: a stiff sheet that bows a little, with a thickness. */
function letter(map, bow) {
  const g = new THREE.BoxGeometry(1, 0.683, 0.022, 24, 12, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    const bend = (x * x * 4 - 0.4) * 0.12 + 0.05 * Math.sin(x * 3 + y * 4);
    p.setZ(i, p.getZ(i) + bow * bend);
  }
  g.computeVertexNormals();
  const face = new THREE.MeshStandardMaterial({ map, emissiveMap: map, roughness: 0.92 });
  const edge = new THREE.MeshStandardMaterial({ color: "#e4cfa6", roughness: 1 });
  return new THREE.Mesh(g, [edge, edge, edge, edge, face, face]);
}

/** Letters of three papers in turn. */
export function letters(fox) {
  const maps = PAPERS.map((hue) => envelope(fox, hue));
  return (i, bow) => letter(maps[i % maps.length], bow);
}

/** What hangs in front of a wall darkens it a little: a soft patch behind the thing. */
export function shade(width, height, strength) {
  const [canvas, g] = sheet(256, 256);
  g.filter = "blur(18px)";
  g.fillStyle = `rgba(24,9,2,${strength})`;
  g.fillRect(44, 44, 168, 168);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.52, height * 1.52),
    new THREE.MeshBasicMaterial({ map: texture(canvas), transparent: true, depthWrite: false })
  );
}

function wood(seed) {
  const [canvas, g] = sheet(1024, 128);
  const r = random(seed);
  g.fillStyle = "#7a4a24";
  g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 170; i++) {
    g.globalAlpha = 0.1 + r() * 0.25;
    g.strokeStyle = r() < 0.6 ? "#3d1f0b" : "#b98048";
    g.lineWidth = 1 + r() * 3;
    const y = r() * 128;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(300, y + r() * 12 - 6, 700, y + r() * 12 - 6, 1024, y);
    g.stroke();
  }
  return texture(canvas);
}

/** Karman's portrait: the site's own drawing on a painted ground, a pale mount, and a wooden frame. */
export function portrait(fox, width, height, seed) {
  const all = new THREE.Group();
  const [W, H, m] = [1024, Math.round((1024 * height) / width), 92];
  const [canvas, g] = sheet(W, H);
  const r = random(seed);
  g.fillStyle = "#f3e6cb";
  g.fillRect(0, 0, W, H);
  fibers(g, W, H, { seed, dark: "#a98455", light: "#ffffff", count: 700, blot: 0.1 });
  g.save();
  g.shadowColor = "rgba(60,30,10,.55)";
  g.shadowBlur = 10;
  g.shadowOffsetY = 3;
  g.fillStyle = "#4f8f8c";
  g.fillRect(m, m, W - 2 * m, H - 2 * m);
  g.restore();
  g.save();
  g.beginPath();
  g.rect(m, m, W - 2 * m, H - 2 * m);
  g.clip();
  // gouache: broad strokes laid over one another, paler round his head
  const [near, far] = [
    ["#a9d0bf", "#86bbb0"],
    ["#3b7a7c", "#5a9a94", "#2d6469"],
  ];
  for (let i = 0; i < 1500; i++) {
    const [x, y, a, l] = [r() * W, r() * H, -0.5 + r() * 0.8, 40 + r() * 130];
    const hues = Math.hypot(x - W / 2, y - H / 2) / W < 0.36 ? near : far;
    g.globalAlpha = 0.16 + r() * 0.2;
    g.strokeStyle = hues[Math.floor(r() * hues.length)];
    g.lineWidth = 8 + r() * 22;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + Math.cos(a) * l * 0.5,
      y + Math.sin(a) * l * 0.5 - 8,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l
    );
    g.stroke();
  }
  g.globalAlpha = 1;
  const fw = W * 0.7;
  const fh = (fw * 128) / 120;
  g.drawImage(fox, (W - fw) / 2, H * 0.52 - fh / 2, fw, fh);
  g.restore();
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture(canvas) })
  );
  face.position.z = 0.012;
  face.name = "face";
  all.add(face);
  // four bars, their corners mitered
  const map = wood(seed + 3);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, roughness: 0.55 });
  const t = width * 0.105;
  const bar = (length) => {
    const s = new THREE.Shape();
    s.moveTo(-length / 2, 0);
    s.lineTo(length / 2, 0);
    s.lineTo(length / 2 + t, t);
    s.lineTo(-length / 2 - t, t);
    s.closePath();
    const geometry = new THREE.ExtrudeGeometry(s, {
      depth: 0.03,
      bevelSize: 0.006,
      bevelThickness: 0.008,
      bevelSegments: 4,
    });
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.9 + 0.5, uv.getY(i) / t);
    return new THREE.Mesh(geometry, mat);
  };
  for (const [length, x, y, turn] of [
    [width, 0, height / 2, 0],
    [width, 0, -height / 2, Math.PI],
    [height, width / 2, 0, -Math.PI / 2],
    [height, -width / 2, 0, Math.PI / 2],
  ]) {
    const b = bar(length);
    b.position.set(x, y, 0);
    b.rotation.z = turn;
    all.add(b);
  }
  return all;
}
