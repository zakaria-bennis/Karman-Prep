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

/* a vector between two stars: a fine line that stops just short of each, and a slow light that travels along it */
export const VECTOR_VERT = /* glsl */ `
  attribute float aAlong; attribute float aAcross; attribute float aOrder; attribute float aLen;
  varying float vAlong; varying float vAcross; varying float vOrder; varying float vLen; varying vec2 vWorld;
  void main() {
    vAlong = aAlong; vAcross = aAcross; vOrder = aOrder; vLen = aLen;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xy;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const VECTOR_FRAG = /* glsl */ `
  precision highp float;
  uniform float uDraw, uHeld, uCount, uTime, uSurge, uFade, uS, uSeed; uniform vec2 uN;
  varying float vAlong; varying float vAcross; varying float vOrder; varying float vLen; varying vec2 vWorld;
  void main() {
    if (dot(uN, vWorld) - uS < 0.0) discard;                 // the seam cuts it
    float t = clamp(uDraw * uCount - vOrder, 0.0, 1.0);        // how much of this vector is drawn
    if (vAlong > t) discard;
    float core = exp(-vAcross * vAcross * 95.0);
    float air = exp(-abs(vAcross) * 5.0) * smoothstep(1.0, 0.7, abs(vAcross));
    float breath = 0.86 + 0.14 * sin(uTime * 0.8 + uSeed * 6.0);
    float run = pow(0.5 + 0.5 * sin(vAlong * vLen * 5.0 + vOrder * 2.0 - uTime * (0.9 + uSurge * 2.0)), 4.0);
    float tip = exp(-abs(vAlong - t) * vLen * 14.0) * step(t, 0.999);                 // the end, while it is drawn
    float gap = smoothstep(0.03, 0.09, min(vAlong, 1.0 - vAlong) * vLen);
    vec3 col = mix(vec3(0.55, 0.72, 1.0), vec3(0.90, 0.95, 1.0), core * 0.6 + tip * 0.4);
    float a = (core * (0.40 + 0.22 * run) + air * 0.055) * breath * gap * (1.0 + uSurge * 0.6) + tip * (core + air * 0.35) * 0.8;
    gl_FragColor = vec4(col, a * uFade * uHeld);
  }
`;
export const STAR_VERT = /* glsl */ `
  attribute float aMag; attribute float aPhase; attribute float aLit; attribute vec2 aFrom;
  uniform float uPx, uGather;
  varying float vMag; varying float vPhase; varying float vLit; varying float vHome; varying vec2 vWorld;
  void main() {
    vMag = aMag; vPhase = aPhase; vLit = aLit;
    // they do not all set off together, and none comes in a straight line
    float k = smoothstep(0.0, 1.0, clamp(uGather * 1.5 - aPhase * 0.5, 0.0, 1.0));
    vHome = k;
    vec2 at = position.xy + aFrom * (1.0 - k) + vec2(-aFrom.y, aFrom.x) * k * (1.0 - k) * 0.9;
    vec4 w = modelMatrix * vec4(at, 0.0, 1.0);
    vWorld = w.xy;
    gl_Position = projectionMatrix * viewMatrix * w;
    gl_PointSize = uPx;
  }
`;
/* a star as a lens gives it: a hard bright point, and a little light spilled round the brighter ones */
export const STAR_FRAG = /* glsl */ `
  precision highp float;
  uniform float uDraw, uHeld, uCount, uTime, uSurge, uFade, uShow, uS; uniform vec2 uN;
  varying float vMag; varying float vPhase; varying float vLit; varying float vHome; varying vec2 vWorld;
  void main() {
    if (dot(uN, vWorld) - uS < 0.0) discard;
    float r = length(gl_PointCoord - 0.5);
    float reach = uDraw * uCount - vLit;                       // has the drawing reached this star yet
    float lit = smoothstep(-0.15, 0.25, reach) * uHeld * step(0.001, uDraw);
    float flare = exp(-abs(reach) * 2.2) * step(0.001, uDraw) * step(uDraw, 0.999);   // as the line arrives
    float tw = 0.86 + 0.14 * sin(uTime * (1.4 + vPhase * 1.6) + vPhase * 30.0);
    float mag = vMag * (0.45 + 0.25 * vHome + 0.45 * lit) + flare * 0.5;
    float size = 0.026 + 0.022 * mag;
    float core = exp(-r * r / (2.0 * size * size));
    float spill = 0.16 * mag / (1.0 + pow(r / 0.07, 2.0));
    vec3 tint = vPhase < 0.55 ? vec3(0.72, 0.84, 1.0) : vPhase < 0.8 ? vec3(1.0, 0.97, 0.92) : vec3(1.0, 0.82, 0.62);
    vec3 col = mix(tint, vec3(1.0), core * 0.7);
    float a = (core * (0.35 + 0.9 * mag) + spill * (1.0 + uSurge * 0.5)) * tw * smoothstep(0.5, 0.25, r);
    gl_FragColor = vec4(col, a * uFade * uShow);
  }
`;
