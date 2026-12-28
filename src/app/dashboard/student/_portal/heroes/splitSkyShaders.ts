// The shaders of the split sky (splitSky.ts) that lie over its land (valleyLand.ts): the odd shooting star, the seam's
// light, the vector lines and the stars.

/* chosen: both go with the land as that opens like an iris */
const IRIS = /* glsl */ `
  uniform float uS, uOpen;
  uniform vec2 uN, uHalf, uFocus;
  varying vec2 vP;
  float here() {
    float edge = uOpen * (length(uHalf) * 2.0 + 1.6) - 0.8;
    return uOpen <= 0.0 ? 1.0 : smoothstep(edge - 1.6, edge, length(vP - uFocus));
  }
`;

export const SHOOTING = /* glsl */ `
  precision highp float;
  uniform vec4 uShoot;   // where it starts (xy), how far along it is (z), how bright (w)
  ${IRIS}
  void main() {
    vec2 dir = normalize(vec2(-0.99, -0.13));                       // across the sky, barely falling
    vec2 pa = vP - (uShoot.xy + dir * uShoot.z * uHalf.x * 1.7);
    float hh = clamp(dot(pa, -dir) / 1.1, 0.0, 1.0);
    float streak = exp(-length(pa + dir * hh * 1.1) * 70.0) * (1.0 - hh);
    vec3 col = step(uS, dot(uN, vP)) * vec3(1.0, 0.96, 0.86) * streak * uShoot.w * sin(3.1416 * uShoot.z) * 2.2;
    gl_FragColor = vec4(col * here(), 0.0);                         // light only: it adds to what is under it
  }
`;

/* The seam, drawn after everything else in the scene, so nothing of either country can cover any part of it (founder,
   2026-12-27: "being cut off by the environment"). Its middle is a line of its own color and not only light: light
   added to the bright evening sky or to a lit page is white on white, and the line seemed to stop there. */
export const SEAM = /* glsl */ `
  precision highp float;
  uniform float uLine;   // how far it has come up: whole from the first moment, never drawn along its length
  uniform float uPx;     // one point of the screen, in the stage's own units
  ${IRIS}
  void main() {
    float d = abs(dot(uN, vP) - uS);
    float core = smoothstep(2.2 * uPx, 1.0 * uPx, d);
    vec3 glow = vec3(1.0, 0.86, 0.62) * exp(-d * 22.0) * 0.8;
    float a = uLine * here();
    gl_FragColor = vec4((glow * (1.0 - core) + vec3(1.0, 0.95, 0.8) * core) * a, core * a);
  }
`;

/* a vector between two stars: a fine line with a faint halo, and a slow light that travels along it */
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
  uniform float uDraw, uCount, uTime, uSurge, uFade, uS, uSeed; uniform vec2 uN;
  varying float vAlong; varying float vAcross; varying float vOrder; varying float vLen; varying vec2 vWorld;
  void main() {
    if (dot(uN, vWorld) - uS < 0.0) discard;                 // the seam cuts it
    float t = clamp(uDraw * uCount - vOrder, 0.0, 1.0);        // how much of this vector is drawn
    if (vAlong > t) discard;
    float core = exp(-vAcross * vAcross * 70.0);
    float halo = exp(-abs(vAcross) * 4.5);
    float breath = 0.75 + 0.25 * sin(uTime * 0.8 + uSeed * 6.0);                        // it breathes
    float run = 0.5 + 0.5 * sin(vAlong * vLen * 9.0 - uTime * (1.1 + uSurge * 2.5) + vOrder);   // and flows
    float tip = exp(-abs(vAlong - t) * vLen * 22.0) * step(t, 0.999) * core;           // the end, while it is drawn
    float ends = smoothstep(0.0, 0.08, vAlong) * smoothstep(1.0, 0.92, vAlong);
    vec3 col = mix(vec3(0.60, 0.76, 1.0), vec3(0.95, 0.95, 1.0), core);
    float a = (core * (0.30 + 0.16 * run) + halo * 0.055) * breath * ends * (1.0 + uSurge * 0.7) + tip * 0.5;
    gl_FragColor = vec4(col, a * uFade);
  }
`;
export const STAR_VERT = /* glsl */ `
  attribute float aMag; attribute float aPhase; attribute float aLit;
  uniform float uPx;
  varying float vPhase; varying float vLit; varying vec2 vWorld;
  void main() {
    vPhase = aPhase; vLit = aLit;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xy;
    gl_Position = projectionMatrix * viewMatrix * w;
    gl_PointSize = uPx * (0.6 + aMag * 0.4);
  }
`;
export const STAR_FRAG = /* glsl */ `
  precision highp float;
  uniform float uDraw, uCount, uTime, uSurge, uFade, uS, uJoined; uniform vec2 uN;
  varying float vPhase; varying float vLit; varying vec2 vWorld;
  void main() {
    if (dot(uN, vWorld) - uS < 0.0) discard;
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    float reach = uDraw * uCount - vLit;                       // has the drawing reached this star yet
    float lit = smoothstep(-0.15, 0.25, reach) * uJoined;
    float flare = exp(-abs(reach) * 3.0) * uJoined;            // a small flare as the vector arrives
    float tw = 0.72 + 0.28 * sin(uTime * (1.4 + vPhase * 1.6) + vPhase * 30.0);
    float core = exp(-r * r * 260.0);
    float halo = exp(-r * 12.0) * 0.22;
    vec3 col = mix(vec3(0.70, 0.84, 1.0), vec3(1.0, 0.97, 0.90), core);
    float a = (core * 1.1 + halo * tw) * (0.5 + 0.5 * lit) * (1.0 + uSurge * 0.6) + flare * (core + halo * 0.8);
    a *= smoothstep(0.5, 0.3, r);                              // nothing reaches the corners of the point's square
    gl_FragColor = vec4(col, a * uFade);
  }
`;
