/* How the slates of the AI sculpture are painted (slates.ts): dark split stone, and the chalk that is on it so far. */
import { LIVE_LIGHT, SHARED } from "./paint";

export const SLATE_VERT = /* glsl */ `
precision highp float;
uniform vec2 uHalf;
varying vec3 vAt;
varying vec2 vPlace;
void main() {
  /* right is x, up the slate is away */
  vPlace = position.xz * vec2(1.0, -1.0) * uHalf;
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;

export const SLATE_FRAG = /* glsl */ `
${SHARED}
${LIVE_LIGHT}
uniform mat3 uTurn;
uniform sampler2D uLines;
uniform vec2 uHalf;
uniform float uSec;
varying vec3 vAt;
varying vec2 vPlace;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec3 flat_ = normalize(uTurn * vec3(0.0, 1.0, 0.0));
  vec3 real = vec3(vAt.x, abs(vAt.y), vAt.z);
  float seen = uDay > 0.99 || uRaw > 0.5 ? 1.0 : unshaded(real, flat_);
  vec3 lit = uDay * sky(uSkyDay, flat_) + (1.0 - uDay) * (sky(uSkyDusk, flat_) + lamp(real, flat_) * seen);
  /* the frame keeps the room off its edges */
  vec2 in_ = uHalf - abs(vPlace);
  lit *= 0.55 + 0.45 * smoothstep(0.0, 0.03, min(in_.x, in_.y));
  float here = smoothstep(7.0, 2.6, abs(vAt.x - uHere));
  lit *= mix(mix(0.62, 1.0, here), 1.0, uDay);
  /* split stone, and the dust of older lessons */
  float grain = cloud(vPlace * vec2(60.0, 210.0)) * 0.5 + cloud(vPlace * vec2(140.0, 420.0) + 5.0) * 0.3;
  vec3 skin = vec3(0.036, 0.043, 0.05) * (0.8 + 0.5 * grain);
  skin += vec3(0.022) * smoothstep(0.35, 0.9, cloud(vPlace * vec2(7.0, 11.0) + 2.0));
  /* the pictures are square, as wide as the slate */
  vec2 line = texture2D(uLines, vPlace / (2.0 * uHalf.x) + 0.5).rg;
  float drawn = line.r * step(0.001, line.g) * smoothstep(0.0, 0.03, uSec - line.g);
  /* chalk catches on the stone's grain */
  float bite = 0.66 + 0.5 * cloud(vPlace * 640.0) * (0.55 + 0.45 * grain) + 0.2 * (hash(floor(vPlace * 900.0)) - 0.5);
  skin = mix(skin, vec3(0.78, 0.77, 0.73), clamp(drawn * bite, 0.0, 1.0));
  gl_FragColor = finish(skin * lit);
}
`;
