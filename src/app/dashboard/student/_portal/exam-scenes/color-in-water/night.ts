// Ink by night: deep dark water, and color lit from behind.
import { tank } from "./tank";

export const open = tank(
  [
    [1.0, 0.1, 0.34],
    [0.03, 0.72, 0.8],
    [1.7, 0.72, 0.07],
    [0.3, 0.16, 1.0],
    [1.0, 0.2, 0.13],
  ],
  `vec3 tank(vec2 p, vec4 ink, vec2 lean){
    float x = p.x / shape;
    float behind = exp(-pow(length((p - vec2(shape * 0.60, 0.45)) * vec2(0.30, 0.75)), 2.0));
    vec3 c = mix(vec3(0.0005, 0.002, 0.010), vec3(0.003, 0.016, 0.045) + vec3(0.006, 0.030, 0.060) * near * near, behind);
    vec3 dye = ink.rgb / (ink.a + 0.02);
    // a thin veil only tints the dark; where a sheet is seen edge on, or two lie over each other, the light gathers
    float veil = 1.0 - exp(-ink.a * 0.040), fold = 1.0 - exp(-ink.a * ink.a * 0.0030);
    float light = (0.30 + 0.85 * behind) * (1.0 + 1.1 * near * near) * (1.0 + 0.5 * clamp(dot(lean, vec2(-0.45, 0.8)), -0.3, 0.6));
    // behind the words the ink stays in the dark
    light *= mix(0.35, 1.0, smoothstep(0.14, 0.38, x));
    c *= exp(-ink.a * 0.05);
    c += (dye * veil * 0.60 + mix(dye, vec3(1.0), 0.10) * fold * 1.25) * light;
    c = 1.0 - exp(-c * 1.7);
    return pow(c, vec3(1.0 / 1.75));
  }`
);
