// The colors of a peacock's feather by their place on it, for both halves.

/** GLSL: `vec4 colors(vec2 p, float shade, float turn)`: the color of the barbs at `p`, and how near the eye they are. */
export const COLORS = `
float egg(vec2 p, vec2 c, vec2 r){ return length((p - c) / r); }
/* the eye, from its heart out: every ring is one color of light, thrown back by the barbs' fine lattice */
vec4 colors(vec2 p, float shade, float turn){
  float rag = (shade - 0.8) * 0.10; vec2 q = vec2(p.x, p.y + 0.06);
  // the heart is notched where the shaft enters it
  float notch = 0.070 * exp(-q.x * q.x / 0.009) * smoothstep(0.06, -0.16, q.y);
  float heart = egg(q, vec2(0.0, -0.01 + notch), vec2(0.185, 0.155)) + rag * 0.5, blue = egg(q, vec2(0.0, 0.015 + notch * 0.5), vec2(0.285, 0.260)) + rag * 0.6;
  float bronze = egg(q, vec2(0.0, 0.075), vec2(0.430, 0.455)) + rag, lime = egg(q, vec2(0.0, 0.10), vec2(0.490, 0.530)) + rag, plum = egg(q, vec2(0.0, 0.11), vec2(0.545, 0.600)) + rag, green = egg(q, vec2(0.0, 0.10), vec2(0.70, 0.78)) + rag * 1.6;
  float k = clamp(turn * 0.9, -1.0, 1.0);
  vec3 herl = mix(vec3(0.20, 0.36, 0.07), vec3(0.42, 0.25, 0.08), 0.5 + 0.5 * k) * 0.80;
  vec3 c = mix(mix(vec3(0.10, 0.52, 0.16), vec3(0.34, 0.50, 0.06), 0.5 + 0.5 * k), herl, smoothstep(0.96, 1.30, green));
  c = mix(mix(vec3(0.42, 0.20, 0.26), vec3(0.50, 0.32, 0.10), 0.5 + 0.5 * k), c, smoothstep(0.93, 1.05, plum));
  c = mix(mix(vec3(0.34, 0.72, 0.12), vec3(0.78, 0.68, 0.14), 0.5 + 0.5 * k), c, smoothstep(0.94, 1.04, lime));
  c = mix(mix(vec3(0.62, 0.26, 0.07), vec3(0.74, 0.42, 0.10), 0.5 + 0.5 * k), c, smoothstep(0.93, 1.03, bronze));
  c = mix(mix(vec3(0.00, 0.40, 1.05), vec3(0.02, 0.95, 0.84), 0.5 + 0.5 * k), c, smoothstep(0.90, 1.06, blue));
  c = mix(mix(vec3(0.045, 0.020, 0.26), vec3(0.03, 0.05, 0.36), 0.5 + 0.5 * k), c, smoothstep(0.88, 1.05, heart));
  return vec4(c, smoothstep(1.3, 0.9, green));
}`;
