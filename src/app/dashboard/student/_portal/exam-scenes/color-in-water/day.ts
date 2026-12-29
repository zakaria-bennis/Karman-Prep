// Ink by day: a bright white tank, and dye that takes light away from it, as in a studio photograph.
import { tank } from "./tank";

export const open = tank(
  [
    [0.1, 1.25, 0.5],
    [1.35, 0.2, 0.2],
    [0.04, 0.48, 1.5],
    [0.72, 0.95, 0.1],
    [0.06, 0.85, 0.8],
  ],
  `vec3 tank(vec2 p, vec4 ink, vec2 lean){
    float x = p.x / shape;
    vec3 ground = mix(vec3(0.80, 0.90, 0.96), vec3(0.985, 0.992, 0.995), smoothstep(0.9, 0.0, length((p - vec2(shape * 0.58, 0.55)) * vec2(0.24, 0.8))));
    vec3 c = ground * exp(-ink.rgb * 0.135);
    // thick ink still sends a little of its own color back
    c += (1.0 - exp(-ink.a * 0.05)) * 0.10 * exp(-ink.rgb / (ink.a + 0.1) * 2.2) * (1.0 + 2.0 * dot(lean, vec2(-0.5, 0.8)));
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  }`
);
