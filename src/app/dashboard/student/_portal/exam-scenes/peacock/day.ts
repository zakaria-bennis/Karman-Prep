// By day the same fan in a pale garden with the sun behind it: the light comes through the barbs, and every feather
// glows in its own green, gold and turquoise.
import type { OpenScene } from "../stage";
import { COLORS } from "./eye";
import { fanOf } from "./fan";

export const open: OpenScene = (stage) =>
  fanOf(stage, {
    light: [-0.4, 0.6, 0.7],
    depth: 0.9,
    shadow: [0.05, 0.1, 0.03, 0.46],
    garden: "/exam-scenes/peacock/garden.webp",
    plume: `
${COLORS}
vec3 plume(vec2 p, vec3 way, float shade, float shine, float turn){
  vec4 k = colors(p, shade, turn); vec3 c = k.rgb; float lit = 0.5 + 0.5 * turn, s2 = shine * shine;
  // loose barbs let the most light through and turn to gold green
  c = mix(mix(c * 1.35, vec3(0.50, 0.60, 0.10), 0.35), c * mix(0.75, 1.12, smoothstep(0.02, 0.30, dot(c, vec3(0.3, 0.6, 0.1)))), k.a);
  // the heart of the eye stays a deep violet blue in the sun
  c += vec3(0.05, 0.0, 0.42) * smoothstep(0.14, 0.03, dot(k.rgb, vec3(0.3, 0.6, 0.1))) * k.a;
  vec3 sun = vec3(1.0, 0.93, 0.76), through = sqrt(max(c, 0.0)) * c;
  return shade * (c * (vec3(0.15, 0.19, 0.20) + sun * (0.22 * lit + 1.25 * shine)) + through * sun * mix(0.85, 0.70, k.a) * shade) + sun * s2 * s2 * 0.09 * k.a;
}
vec3 quillLight(vec3 bone, float shine){ return mix(bone, vec3(0.96, 0.88, 0.68), 0.6) * (0.62 + 0.45 * shine); }`,
    behind: `
vec3 behind(vec2 uv){
  vec2 at = vec2(uv.x * 0.98 + 0.012 * sin(t * 0.05), 0.35 + (uv.y - 0.5) * 2.6 / shape + 0.01 * sin(t * 0.04)); vec3 c = pow(texture(garden, at).rgb, vec3(1.9));
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  // a garden in full light, pale and airy, brightest where the sun comes in
  c = mix(vec3(g), c, 0.95) * 1.7 + mix(vec3(0.34, 0.44, 0.32), vec3(0.46, 0.60, 0.62), uv.y);
  // behind the open fan it is deeper, so the feathers glow against it
  c *= mix(vec3(1.0), vec3(0.50, 0.66, 0.40), smoothstep(0.5, 1.0, near) * smoothstep(0.15, 0.5, uv.x)); return c + vec3(0.42, 0.38, 0.24) * exp(-pow((uv.x - 0.42) / 0.30, 2.0)) * uv.y;
}`,
    finish: `
  // the sun over the open fan
  vec2 to = (uv - vec2(0.60, 1.20)) * vec2(shape, 1.0) / vec2(2.8, 1.1); c += (c * 0.40 + 0.03) * (0.4 + 0.6 * near) * exp(-dot(to, to)) * vec3(1.0, 0.88, 0.60);
  c = 1.0 - exp(-c * 1.75); c = pow(c, vec3(1.0 / 1.75));`,
  });
