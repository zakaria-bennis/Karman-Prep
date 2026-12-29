// Saturn's rings from the inside out, as the Voyager and Cassini craft measured them: where each ring, gap and wave
// lies (published radii, in kilometers), how thick it is (its optical depth) and how bright its ice is. The finest
// ringlets, which no list names, are drawn with a fixed seed in the character of their ring.
import type { Stage } from "../stage";

/** The globe's radius at its equator: every length in this scene is counted in it. */
const GLOBE = 60268;
const STEPS = 4096;
const FROM = 72000;
const TO = 141500;
export const RINGS = { from: FROM / GLOBE, to: TO / GLOBE } as const;

const fract = (x: number) => x - Math.floor(x);
const speck = (i: number, seed: number) => fract(Math.sin(i * 127.1 + seed * 311.7) * 43758.5453);
function wander(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const k = f * f * (3 - 2 * f);
  return (speck(i, seed) * (1 - k) + speck(i + 1, seed) * k) * 2 - 1;
}
/** Ringlets of many widths at once, from `wide` kilometers down. */
function ringlets(km: number, wide: number, seed: number, octaves = 5): number {
  let sum = 0;
  let size = wide;
  let much = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += much * wander(km / size, seed + i * 7);
    size *= 0.43;
    much *= 0.72;
  }
  return sum;
}
const ramp = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const inside = (km: number, middle: number, width: number) =>
  ramp(width / 2 + 14, width / 2 - 8, Math.abs(km - middle));

/** Narrow thick bands in the thin C ring: middle, width, depth. */
const PLATEAUS = [
  [75850, 90, 0.35],
  [76260, 60, 0.4],
  [77160, 110, 0.35],
  [79240, 90, 0.35],
  [82050, 140, 0.35],
  [83000, 90, 0.4],
  [84850, 190, 0.45],
  [85680, 210, 0.42],
  [86440, 250, 0.42],
  [87530, 60, 1.6],
  [88400, 180, 0.45],
  [89230, 190, 0.45],
  [89880, 170, 0.42],
  [90500, 180, 0.42],
  [91000, 120, 0.4],
] as const;
/** Empty lanes: middle, width. Colombo, Maxwell, Bond, Dawes; Huygens and the Cassini division's others; Encke; Keeler. */
const GAPS = [
  [77870, 170],
  [87430, 90],
  [87625, 100],
  [88710, 40],
  [90210, 40],
  [117710, 150],
  [117960, 190],
  [118230, 60],
  [118620, 90],
  [118960, 70],
  [119960, 240],
  [133589, 325],
  [136505, 42],
] as const;
/** Waves that moons raise in the A and B rings: where they start, how far they run, which way (+ outward). */
const WAVES = [
  [96250, 700, 1],
  [125270, 420, 1],
  [127650, 260, 1],
  [130700, 460, 1],
  [131900, 380, -1],
  [132300, 520, 1],
  [134265, 420, 1],
] as const;

/** Optical depth at a distance from Saturn's middle. */
function depth(km: number): number {
  let d = 0;
  if (km > 74490 && km < 92000) {
    d = 0.05 + 0.1 * ramp(78000, 91500, km) + 0.03 * ringlets(km, 900, 3);
    for (const [at, wide, much] of PLATEAUS) d += much * inside(km, at, wide);
  } else if (km < 99000 && km >= 92000) {
    d = 1.05 + 0.75 * ringlets(km, 520, 11, 6) + 0.5 * ramp(92500, 92000, km);
  } else if (km < 104500 && km >= 99000) {
    d = 1.75 + 2.1 * ringlets(km, 360, 17, 6);
  } else if (km < 110000 && km >= 104500) {
    d = 3.6 + 2.2 * ringlets(km, 420, 23, 6);
  } else if (km < 117580 && km >= 110000) {
    d = 2.5 + 2.4 * ringlets(km, 300, 29, 6);
  } else if (km < 122170 && km >= 117580) {
    d = 0.09 + 0.05 * ringlets(km, 260, 31) + 0.12 * ramp(120400, 122100, km);
    d += 0.5 * inside(km, 117835, 26);
  } else if (km < 136775 && km >= 122170) {
    d = 0.52 + 0.55 * ramp(125000, 122200, km) + 0.16 * ramp(133700, 136400, km);
    d += 0.13 * ringlets(km, 700, 37, 6);
    d += 0.25 * inside(km, 133589, 16);
  } else if (km > 139900 && km < 140500) {
    d = 0.16 * Math.exp(-(((km - 140180) / 70) ** 2));
  }
  for (const [start, runs, way] of WAVES) {
    const far = (km - start) * way;
    if (far > 0 && far < runs * 2.5)
      // the wave's crests crowd together as it runs
      d *= 1 + 0.7 * Math.exp(-far / (runs * 0.7)) * Math.sin((far * far) / (runs * 16) + far / 40);
  }
  for (const [at, wide] of GAPS) d *= 1 - inside(km, at, wide) * (at === 133589 ? 0.97 : 1);
  if (km > 117570 && km < 117585) d *= 0.5;
  return Math.max(0, Math.min(5, d));
}

/** How bright the ice is and its color: clean and sandy in B, gray in the division, dusky in C. */
function ice(km: number): [number, number, number] {
  const b = ramp(91500, 94500, km);
  const div = ramp(117300, 117700, km) * ramp(122600, 121900, km);
  const a = ramp(121800, 122600, km);
  const fine = 1 + 0.62 * ringlets(km, 820, 41, 6);
  const light = (0.2 + 0.42 * b + 0.2 * ramp(97000, 106000, km) - 0.42 * div - 0.22 * a) * fine;
  const sandy = 0.35 + 0.65 * b * (1 - div) * (1 - 0.35 * a) + 0.18 * ringlets(km, 1500, 47, 3);
  return [light, light * (1 - 0.13 * sandy), light * (1 - 0.35 * sandy)];
}

/** A strip from the inner edge to the outer: the ice's color, and how much of the light straight down it stops. */
export function ringStrip(stage: Stage): WebGLTexture {
  const { gl } = stage;
  const strip = new Float32Array(STEPS * 4);
  for (let i = 0; i < STEPS; i++) {
    let stops = 0;
    // three samples a step, so a gap thinner than a step still counts
    for (let k = 0; k < 3; k++)
      stops += 1 - Math.exp(-depth(FROM + ((i + (k + 0.5) / 3) / STEPS) * (TO - FROM)));
    strip.set([...ice(FROM + ((i + 0.5) / STEPS) * (TO - FROM)), stops / 3], i * 4);
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, STEPS, 1, 0, gl.RGBA, gl.FLOAT, strip);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
