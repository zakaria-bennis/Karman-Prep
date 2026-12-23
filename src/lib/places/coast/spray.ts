/*
 * The spray: where a swell strikes the rock, drops go up, hang and fall back. Each puff belongs to one spot at
 * the waterline and to the swell that has just arrived there, so it goes up with the foam below it.
 */
import { BufferAttribute, BufferGeometry } from "three";
import { AIR, HEAD } from "./air";
import { BEAT, WAVES } from "./sea";
import type { Sheet } from "./shape";

/** Spots along the waterline, a handful of puffs at each. */
export function sprayPoints(sheets: Sheet[], small: boolean): BufferGeometry {
  let seed = 97;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spots: number[] = [];
  const chance: number[] = [];
  for (const { part, geometry } of sheets) {
    const pos = geometry.getAttribute("position");
    const wide = part.cols + 1;
    const apart = part.cols > 1000 ? 7 : Math.round(part.cols / 14);
    for (let c = 0; c < part.cols; c += apart) {
      let j = 0;
      while (j < part.rows - 1 && pos.getY(j * wide + c) < 1.5) j++;
      const i = j * wide + c;
      for (let n = 0; n < (small ? 6 : 14); n++) {
        spots.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        chance.push(next(), next(), next(), next());
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(spots), 3));
  g.setAttribute("r", new BufferAttribute(Float32Array.from(chance), 4));
  return g;
}

export const SPRAY_VERT =
  HEAD +
  WAVES +
  /* glsl */ `
attribute vec4 r;
uniform float uPx;
varying float vA;
varying vec3 vP;
varying float vTurn;
void main() {
  vec3 p = position;
  float b = beat(p.xz) - .5, n = floor(b), t = fract(b) * ${BEAT.toFixed(4)} - r.w * .5;
  float open = texture2D(uWater, onMap(p.xz)).g;
  float s = size(n, p.xz + r.xy * 20.) * (.3 + .75 * open);
  float big = smoothstep(.62, 1.15, s);
  // away from the rock, up, and down again
  vec2 m = onMap(p.xz);
  vec2 off = vec2(texture2D(uShore, m + vec2(.006, 0.)).r - texture2D(uShore, m - vec2(.006, 0.)).r,
    texture2D(uShore, m + vec2(0., .018)).r - texture2D(uShore, m - vec2(0., .018)).r);
  off /= max(length(off), .05);
  float up = (4. + 9. * r.x * r.x) * big;
  p.y += up * t - 3.6 * t * t;
  p.xz += off * (1.5 + (1.5 + 3. * r.y) * t) + (r.zy - .5) * (5. + 3. * t);
  p.x = uCam.x - 100. + mod(p.x - uCam.x + 100., PERIOD);
  float life = 1.2 + 1.5 * r.x;
  vA = big * smoothstep(0., .25, t) * (1. - smoothstep(life * .4, life, t)) * step(0., t) * (.20 + .25 * r.z);
  vP = p;
  vTurn = r.y * 6.28;
  vec4 v = viewMatrix * vec4(p, 1.);
  float away = max(-v.z, 1.);
  vA *= 1. - smoothstep(900., 1500., away);
  gl_Position = vA > .004 ? projectionMatrix * v : vec4(2., 2., 2., 1.);
  gl_PointSize = min(uPx * (1.6 + 2.6 * t + 2. * r.z) / away, 90.);
}
`;

export const SPRAY_FRAG =
  AIR +
  /* glsl */ `
varying float vA;
varying vec3 vP;
varying float vTurn;
void main() {
  vec2 q = gl_PointCoord - .5;
  float far = length(q) * 2.;
  float torn = texture2D(uNoise, q * mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * .22 + vTurn).g;
  float a = vA * smoothstep(1., .15, far + (torn - .5) * .9);
  vec3 c = mix(vec3(.36, .22, .33), vec3(.86, .90, .95), uDay);
  vec3 V = vP - uCam;
  float dist = length(V);
  gl_FragColor = vec4(finish(air(c, vP, V / dist, dist)), a);
}
`;
