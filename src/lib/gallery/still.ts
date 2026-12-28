/*
 * A photograph of an exhibit's own still (emerge.ts), in its frame until the exhibit itself has loaded: no frame is ever
 * empty, and nobody sees the one take the other's place. Taken by scripts/dev/museum/page.mjs (frames).
 */
import {
  BufferAttribute,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type BufferGeometry,
  type IUniform,
} from "three";
import { MIDDLE, OPENING } from "./emerge";

/** How far the canvas lies off the wall. */
export const OFF = 0.007;

/** The canvas follows the round wall. */
export function canvasShape(): BufferGeometry {
  const g = new PlaneGeometry(...OPENING, 32, 1);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) + MIDDLE[0];
    at.setXYZ(i, x, at.getY(i) + MIDDLE[1], OFF + (x * x) / 32);
  }
  return g;
}

export function still(shape: BufferGeometry, uniforms: Record<string, IUniform>): Mesh {
  const m = new Mesh(
    shape,
    new ShaderMaterial({ uniforms, vertexShader: SEEN, fragmentShader: PRINT })
  );
  m.frustumCulled = false;
  return m;
}

const SEEN = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = vec2(uv.x, 1.0 - uv.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
/* the photograph is of the finished picture; the floor and the metal want it as light */
const PRINT = /* glsl */ `
precision highp float;
uniform float uDay, uRaw;
uniform sampler2D uLitDay, uLitDusk;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  if (uDay > 0.004) c += uDay * texture2D(uLitDay, vUv).rgb;
  if (uDay < 0.996) c += (1.0 - uDay) * texture2D(uLitDusk, vUv).rgb;
  gl_FragColor = vec4(uRaw > 0.5 ? pow(c, vec3(2.2)) : c, 1.0);
}
`;
