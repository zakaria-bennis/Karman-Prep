// The shaders of the split sky (splitSky.ts) that lie over its land (valleyLand.ts): the seam's light and the odd
// shooting star, the vector lines and the stars.

export const SEAM = /* glsl */ `
  precision highp float;
  uniform float uS, uOpen;
  uniform vec2 uN, uHalf, uFocus;
  uniform float uLine;   // the seam forms along its length
  uniform vec4 uShoot;   // where it starts (xy), how far along it is (z), how bright (w)
  varying vec2 vP;

  void main() {
    float d = dot(uN, vP) - uS;
    float along = dot(vP, vec2(-uN.y, uN.x)) / length(uHalf);
    float drawn = step(along, uLine * 2.4 - 1.2);
    vec3 col = drawn * (vec3(1.0, 0.86, 0.62) * exp(-abs(d) * 22.0) * 0.8 + vec3(1.0, 0.93, 0.78) * exp(-abs(d) * 170.0) * 0.6);
    vec2 dir = normalize(vec2(-0.99, -0.13));                       // across the sky, barely falling
    vec2 pa = vP - (uShoot.xy + dir * uShoot.z * uHalf.x * 1.7);
    float hh = clamp(dot(pa, -dir) / 1.1, 0.0, 1.0);
    float streak = exp(-length(pa + dir * hh * 1.1) * 70.0) * (1.0 - hh);
    col += step(0.0, d) * vec3(1.0, 0.96, 0.86) * streak * uShoot.w * sin(3.1416 * uShoot.z) * 2.2;
    // chosen: it goes with the land as that opens like an iris
    float edge = uOpen * (length(uHalf) * 2.0 + 1.6) - 0.8;
    col *= uOpen <= 0.0 ? 1.0 : smoothstep(edge - 1.6, edge, length(vP - uFocus));
    gl_FragColor = vec4(col, 0.0);                                  // light only: it adds to what is under it
  }
`;

/* a vector between two stars: a fine line that stops just short of each, and a slow light that travels along it. Where
   it is, how far it is drawn and how much of it is left are worked out in constellations.ts. */
export const VECTOR_VERT = /* glsl */ `
  attribute vec3 aLine;   // how far along (in the figure's units), across (-1 to 1), and its whole length
  attribute vec2 aShow;   // how much of it is left, and 1 while its end is still being drawn
  varying vec3 vLine; varying vec2 vShow; varying vec2 vWorld;
  void main() {
    vLine = aLine; vShow = aShow;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xy;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const VECTOR_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime, uSurge, uFade, uS, uSeed; uniform vec2 uN;
  varying vec3 vLine; varying vec2 vShow; varying vec2 vWorld;
  void main() {
    if (vShow.x <= 0.0 || dot(uN, vWorld) - uS < 0.0) discard;  // the seam cuts it
    float at = vLine.x, off = abs(vLine.y), left = vLine.z - at;
    float core = exp(-off * off * 60.0);
    float air = exp(-off * 4.4) * smoothstep(1.0, 0.6, off);
    float run = pow(0.5 + 0.5 * sin(at * 5.0 - uTime * (0.9 + uSurge * 2.0) + uSeed * 9.0), 4.0);
    float tip = exp(-left * 13.0) * vShow.y;                    // the end, while it is drawn
    float gap = smoothstep(0.025, 0.07, at) * mix(smoothstep(0.025, 0.07, left), 1.0, vShow.y);
    vec3 col = mix(vec3(0.55, 0.72, 1.0), vec3(0.92, 0.96, 1.0), core * 0.6 + tip * 0.4);
    float a = (core * (0.58 + 0.3 * run) + air * 0.1) * gap * (1.0 + uSurge * 0.5) + tip * (core + air * 0.4) * 0.8;
    gl_FragColor = vec4(col, a * uFade * vShow.x);
  }
`;
export const STAR_VERT = /* glsl */ `
  attribute vec2 aStar;   // how bright it is now, and its own chance (its color, when it twinkles)
  uniform float uPx;
  varying vec2 vStar; varying vec2 vWorld;
  void main() {
    vStar = aStar;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xy;
    gl_Position = projectionMatrix * viewMatrix * w;
    gl_PointSize = uPx;
  }
`;
/* a star as a lens gives it: a hard bright point, and a little light spilled round the brighter ones */
export const STAR_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime, uSurge, uFade, uS; uniform vec2 uN;
  varying vec2 vStar; varying vec2 vWorld;
  void main() {
    if (dot(uN, vWorld) - uS < 0.0) discard;
    float mag = vStar.x, own = vStar.y;
    float r = length(gl_PointCoord - 0.5);
    float tw = 0.88 + 0.12 * sin(uTime * (1.4 + own * 1.6) + own * 30.0);
    float size = 0.024 + 0.024 * mag;
    float core = exp(-r * r / (2.0 * size * size));
    float spill = 0.2 * mag * mag / (1.0 + pow(r / 0.07, 2.0));
    vec3 tint = own < 0.55 ? vec3(0.72, 0.84, 1.0) : own < 0.8 ? vec3(1.0, 0.97, 0.92) : vec3(1.0, 0.82, 0.62);
    vec3 col = mix(tint, vec3(1.0), core * 0.7);
    float a = (core * (0.15 + 1.05 * mag) + spill * (1.0 + uSurge * 0.5)) * tw * smoothstep(0.5, 0.25, r);
    gl_FragColor = vec4(col, a * uFade);
  }
`;
