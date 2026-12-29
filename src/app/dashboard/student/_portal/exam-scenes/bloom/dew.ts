// Dew on the petals: small lenses of water that hold a little upside-down picture of the light round them.
import type { Stage } from "../stage";
import { CAMERA, STATES, poseOf, type FlowerLight, type Look } from "./flower";
import { mesh, type Scene3D } from "./mesh";
import { ACROSS, ALONG, PETALS, stillParts } from "./shape";

const MANY = 150;
const PLACE = `#version 300 es
in vec2 corner; in vec4 at; in vec4 out_; in vec2 atlas;
out vec2 q; out vec2 a; out vec3 p; flat out float side; flat out vec3 n;
${CAMERA}
void main(){
  q = corner; a = atlas; side = out_.w; n = normalize(turned(out_.xyz)); p = turned(at.xyz) + n * at.w * 0.35; p.z += at.w;
  gl_Position = seen(p); 
  // looked at from the side, a drop is a low dome on its petal
  vec2 flat_ = normalize(n.xy + 1e-4); float low = mix(0.62, 1.0, abs(n.z)); vec2 c = corner * vec2(1.0, 1.0);
  c += flat_ * dot(c, flat_) * (low - 1.0);
  gl_Position.xy += c * at.w * stand.z * vec2(2.0 / shape, 2.0);
}`;
const PAINT = `#version 300 es
precision highp float;
in vec2 q; in vec2 a; in vec3 p; flat in float side; flat in vec3 n;
layout(location = 0) out vec4 o; layout(location = 1) out float more;
uniform sampler2D light; uniform float near, power, focus; uniform vec3 beam, shine;
vec3 lit(float state){ vec2 k = vec2((a.x + side) * 0.5, (state + a.y) / ${STATES.toFixed(1)}); vec3 c = texture(light, k).rgb; return c * c * power; }
void main(){
  float r = length(q); float cover = smoothstep(1.0, 0.86, r); if (cover < 0.02) discard;
  float s = clamp(near, 0.0, 1.0) * ${(STATES - 1).toFixed(1)}, i = min(floor(s), ${(STATES - 2).toFixed(1)});
  vec3 c = mix(lit(i), lit(i + 1.0), s - i); vec2 to = normalize(beam.xy);
  // light goes in at the top and gathers at the far side; the near side is darker than the petal
  float across = dot(q, to);
  vec3 body = c * mix(0.62, 1.0, smoothstep(0.7, 0.2, r)) * mix(1.55, 0.68, smoothstep(-0.85, 0.65, across));
  body += c * 0.9 * exp(-dot(q + to * 0.52, q + to * 0.52) * 7.0);
  body += shine * 2.6 * exp(-dot(q - to * 0.46, q - to * 0.46) * 34.0);
  body += shine * 0.25 * smoothstep(0.62, 0.95, r) * smoothstep(-0.2, 0.9, across);
  o = vec4(body, cover); more = p.z - focus;
}`;

export function dew(stage: Stage, by: FlowerLight) {
  const { atlas } = stillParts();
  let s = 7;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const drops = Array.from({ length: MANY }, () => {
    const petal = Math.floor(next() * PETALS.length);
    const i = 1 + Math.floor(next() * (ACROSS - 1));
    const j = 4 + Math.floor(next() * (ALONG - 6));
    return {
      point: petal * (ACROSS + 1) * (ALONG + 1) + j * (ACROSS + 1) + i,
      side: next() < 0.6 ? 0 : 1,
      size: 0.0045 + 0.0135 * next() ** 3,
    };
  });
  const where = new Float32Array(MANY * 4);
  const out = new Float32Array(MANY * 4);
  const cell = new Float32Array(MANY * 2);
  drops.forEach((d, k) => cell.set(atlas.subarray(d.point * 2, d.point * 2 + 2), k * 2));
  const quads = mesh(
    stage,
    [
      { data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), size: 2 },
      { data: where, size: 4, live: true, each: true },
      { data: out, size: 4, live: true, each: true },
      { data: cell, size: 2, each: true },
    ],
    new Uint32Array([0, 1, 2, 0, 2, 3])
  );
  const paint = stage.program(PAINT, PLACE, ["corner", "at", "out_", "atlas"]);
  return {
    settle(points: Float32Array, normals: Float32Array) {
      drops.forEach((d, k) => {
        const way = d.side ? -1 : 1;
        for (let c = 0; c < 3; c++) {
          where[k * 4 + c] = points[d.point * 3 + c];
          out[k * 4 + c] = normals[d.point * 3 + c] * way * 1e4;
        }
        where[k * 4 + 3] = d.size;
        out[k * 4 + 3] = d.side;
      });
      quads.set(1, where);
      quads.set(2, out);
    },
    draw(to: Scene3D, look: Look, near: number, focus: number) {
      const { gl } = stage;
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      paint.use({ ...by, near, focus, ...poseOf(look, to.color.w / to.color.h) });
      quads.draw(MANY);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    },
  };
}
