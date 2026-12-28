/*
 * How the globe on /sat-prep is drawn: a hologram, all in grays (founder, 2026-12-27: "a black-and-white and grayscale
 * holographic globe that can be rotated"). Three layers, back to front, each only adding light:
 *
 * BALL    a sphere of smoked glass, so that light reads on it by day too. Its land is engraved in fine lines along the
 *         latitudes, as on a banknote: they swell where the ground is lit and thin out where it falls away. Through the
 *         front the far side shows, faintly. Round it a soft rim; under it the rings of light it stands on.
 * LINES   the coasts, borders and state lines (lines.ts), sharp at every size.
 * PLACES  the countries and states Karman works in, in the site's button color: the one color there is.
 *
 * A band of light climbs through all three every few seconds.
 */
import { SLUGS } from "./land";

const PLACES = SLUGS.length;

/** What every layer reads. `uTurn` goes from the eye's directions to the Earth's; the ball's radius is 1. */
const SHARED = /* glsl */ `
precision highp float;
uniform vec2 uSize;        // the canvas, in its own pixels
uniform vec2 uCenter;      // where the ball's middle stands, in those pixels, from the bottom left
uniform float uFocal;      // how far the picture lies from the eye, in the same pixels
uniform float uDist;       // how far the eye is from the ball's middle
uniform mat3 uTurn;
uniform float uScale;      // the canvas's pixels to one of the page's
uniform float uDay;
uniform float uScan;       // how high the band of light stands; the ball is from -1 to 1
uniform vec2 uGap;         // the engraving: degrees from line to line, and how far every other line has gone
uniform float uTime;
uniform vec3 uGo;          // the site's button color
uniform float uGlow[${PLACES}];
uniform float uFallen;     // how far down the flight is, from 0 to 1
uniform float uPicked;     // one of them is being looked at: the others step back

/** The band: a bright edge, and a tail below it. */
float band(float y) {
  float d = uScan - y;
  return exp(-d * d * 900.0) + 0.45 * smoothstep(0.0, 0.02, d) * exp(-d * 5.5);
}
/** One engraved line at this latitude. \`px\`: degrees to a pixel here; \`half_\`: half its width in pixels. */
float engraved(float lat, float px, float half_) {
  float n = lat / uGap.x;
  float line = floor(n + 0.5);
  float d = abs(n - line) * uGap.x / px;
  float odd = mod(line, 2.0) < 0.5 ? 1.0 : 1.0 - uGap.y;
  float sharp_ = clamp(half_ - d + 0.5, 0.0, 1.0) * odd;
  /* seen from the side the lines run together: an even gray, never a flicker */
  float room = uGap.x / px;
  return mix(min(1.0, half_ * 1.5 / room), sharp_, smoothstep(2.2, 4.4, room));
}
`;

export const BALL_VERT = /* glsl */ `
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const BALL_FRAG = /* glsl */ `
${SHARED}
out vec4 frag;
uniform sampler2D uRelief;
const float DEG = 57.29578;

vec2 place(vec3 e) { return vec2(atan(e.x, e.z), asin(clamp(e.y, -1.0, 1.0))) * DEG; }

/** The land at a point of the ball, as light. */
float land(vec3 n) {
  vec2 at = place(uTurn * n);
  vec2 dx = dFdx(at), dy = dFdy(at);
  dx.x -= 360.0 * floor(dx.x / 360.0 + 0.5);
  dy.x -= 360.0 * floor(dy.x / 360.0 + 0.5);
  vec2 whole = vec2(1.0 / 360.0, -1.0 / 180.0);
  vec2 s = textureGrad(uRelief, vec2(0.5) + at * whole, dx * whole, dy * whole).rg;
  float lit = smoothstep(0.22, 0.82, s.g);
  float px = max(1e-4, length(vec2(dx.y, dy.y)));
  float ink = engraved(at.y, px, uScale * mix(0.34, 1.25, lit));
  return smoothstep(0.35, 0.65, s.r) * (0.055 + ink * mix(0.24, 0.78, lit));
}

/** A ring of light lying flat under the ball. */
float ring(vec2 q, float r, float width) {
  vec2 p = q / vec2(1.0, 0.15);
  float g = length(vec2(dFdx(length(p)), dFdy(length(p))));
  return clamp(width * uScale - abs(length(p) - r) / g + 0.5, 0.0, 1.0);
}

void main() {
  vec2 q = (gl_FragCoord.xy - uCenter) / uFocal;
  vec3 eye = vec3(0.0, 0.0, uDist);
  vec3 dir = normalize(vec3(q, -1.0));
  float along = -dot(eye, dir);
  float pass = length(eye + dir * along);
  float px = along / uFocal;
  float ball = clamp((1.0 - pass) / px + 0.5, 0.0, 1.0);
  float deep = sqrt(max(0.0, 1.0 - pass * pass));
  vec3 rimAt = normalize(eye + dir * along);
  vec3 front = normalize(pass < 1.0 ? eye + dir * (along - deep) : rimAt);
  vec3 back = normalize(pass < 1.0 ? eye + dir * (along + deep) : rimAt);

  /* on the very edge the land would run together into white */
  float near = land(front) * mix(0.4, 1.0, smoothstep(0.05, 0.5, dot(front, -dir)));
  float far = land(back) * (1.0 - smoothstep(0.1, 0.5, uFallen));

  /* the glass: darker toward its middle by day, and lit a little from above */
  float facing = max(0.0, dot(front, -dir));
  float fresnel = pow(1.0 - facing, 3.0);
  float glass = mix(mix(0.52, 0.42, facing), mix(0.74, 0.66, facing), uDay);
  /* on the way down it closes, so the page behind it is gone before the next one opens */
  glass = mix(glass, 0.98, smoothstep(0.1, 0.55, uFallen));
  float tone = mix(0.035, 0.085, uDay) + 0.05 * smoothstep(-0.2, 1.0, dot(front, normalize(vec3(-0.5, 0.75, 0.45))));

  float light = near * (1.0 + 0.9 * band(front.y)) + far * 0.2 * (1.0 + band(back.y));
  light += fresnel * mix(0.42, 0.34, uDay) + 0.05 * band(front.y);
  light += 0.6 * clamp(1.0 - abs(1.0 - pass - px * uScale) / (px * uScale * 1.1), 0.0, 1.0);
  /* the raster every hologram has: fine, level, and slowly climbing */
  light *= 0.93 + 0.07 * sin(gl_FragCoord.y / uScale * 2.1 - uTime * 2.4);

  /* the air round it */
  float gap = max(0.0, pass - 1.0);
  float halo = (exp(-gap * 34.0) * 0.32 + exp(-gap * 8.0) * 0.11) * smoothstep(0.42, 0.1, gap);

  /* what it stands on: two rings and the light that rises from them; it goes as the ball comes closer */
  vec2 b = q * uDist - vec2(0.0, -1.27);
  float stand = smoothstep(4.05, 4.5, uDist);
  float rings = ring(b, 0.62, 0.75) * 0.75 + ring(b, 0.4, 0.5) * 0.5;
  float up = clamp(b.y / 0.42, 0.0, 1.0);
  float wide = mix(0.4, 0.86, up);
  float beam = step(0.0, b.y) * smoothstep(0.0, 0.16, up) * (1.0 - up) * smoothstep(wide, wide * 0.4, abs(b.x)) * 0.24;
  float base = (rings * smoothstep(-0.9, 0.15, -b.y + 0.05) + beam) * stand * (1.0 - ball);

  vec3 ink = vec3(mix(1.0, 0.16, uDay));
  float outA = min(1.0, halo * mix(1.0, 0.8, uDay));
  vec3 outside = vec3(outA) * (1.0 - base) + ink * base;
  float outSolid = outA + base * (1.0 - outA);
  vec3 inside = vec3(min(1.0, tone * glass + light));
  float inSolid = min(1.0, glass + light * (1.0 - glass));
  frag = vec4(mix(outside, inside, ball), mix(outSolid, inSolid, ball));
}
`;

/** From a place on the Earth to the canvas, and how much of the front it is on (0 on the far side). */
const PROJECT = /* glsl */ `
vec3 toEye(vec3 e) { return e * uTurn; }
vec2 onCanvas(vec3 v) { return uCenter + v.xy * uFocal / (uDist - v.z); }
vec4 clip(vec2 p) { return vec4(p / uSize * 2.0 - 1.0, 0.0, 1.0); }
float inFront(vec3 v) { return smoothstep(-0.03, 0.05, v.z - 1.0 / uDist); }
`;

/** A line is a thin upright rectangle from one point to the next, with room at its sides for a soft edge. */
export const LINE_VERT = /* glsl */ `
${SHARED}
${PROJECT}
in vec2 corner;            // which end, and which side
in vec3 from;
in vec3 to;
in vec2 kind;              // what it is (lines.ts), and whose, if it is one of ours
out float vSide;
out vec3 vAt;
flat out vec2 vKind;
void main() {
  vec3 a = toEye(from), b = toEye(to);
  vec2 p = onCanvas(a), q = onCanvas(b);
  vec2 way = q - p;
  way = length(way) > 1e-4 ? normalize(way) : vec2(1.0, 0.0);
  float reach = (kind.x > 3.5 ? 9.0 : 2.0) * uScale;
  vSide = corner.y * reach / uScale;
  vAt = mix(a, b, corner.x);
  vKind = kind;
  vec2 at = mix(p, q, corner.x) + vec2(-way.y, way.x) * corner.y * reach + way * (corner.x - 0.5) * uScale * 0.6;
  gl_Position = clip(at);
}
`;

export const LINE_FRAG = /* glsl */ `
${SHARED}
${PROJECT}
in float vSide;
in vec3 vAt;
flat in vec2 vKind;
out vec4 frag;
void main() {
  float front = inFront(vAt);
  float d = abs(vSide);
  float soft = 0.5 / uScale;
  if (vKind.x > 3.5) {
    float glow = uGlow[int(vKind.y)];
    float core = 1.0 - smoothstep(0.55 + 0.35 * glow - soft, 0.55 + 0.35 * glow + soft, d);
    float air = exp(-d * 0.55) * smoothstep(9.0, 5.0, d) * (0.2 + 0.4 * glow);
    float a = max(core, air) * mix(0.09, 1.0, front) * (1.0 - 0.45 * uPicked * (1.0 - glow));
    vec3 col = mix(uGo, vec3(1.0, 0.98, 0.92), core * (0.25 + 0.35 * glow) * front);
    frag = vec4(col * a, a);
    return;
  }
  /* coast, border, state line, and the net of the globe itself */
  vec2 look = vKind.x < 0.5 ? vec2(0.45, 0.8) : vKind.x < 1.5 ? vec2(0.4, 0.42) : vKind.x < 2.5 ? vec2(0.35, 0.36) : vec2(0.35, 0.13);
  float a = (1.0 - smoothstep(look.x - soft, look.x + soft, d)) * look.y;
  a *= mix(vKind.x < 0.5 ? 0.24 : vKind.x > 2.5 ? 0.45 : 0.1, 1.0, front) * (1.0 + 0.8 * band(vAt.y));
  a = min(1.0, a);
  frag = vec4(vec3(a), a);
}
`;

export const PLACE_VERT = /* glsl */ `
${SHARED}
${PROJECT}
in vec3 position;
in float whose;
out vec3 vEarth;
flat out float vWhose;
void main() {
  vEarth = position;
  vWhose = whose;
  gl_Position = clip(onCanvas(toEye(position)));
}
`;

export const PLACE_FRAG = /* glsl */ `
${SHARED}
${PROJECT}
in vec3 vEarth;
flat in float vWhose;
out vec4 frag;
void main() {
  vec3 e = normalize(vEarth);
  vec3 v = toEye(e);
  float front = inFront(v);
  float glow = uGlow[int(vWhose)];
  float lat = asin(clamp(e.y, -1.0, 1.0)) * 57.29578;
  float px = max(1e-4, length(vec2(dFdx(lat), dFdy(lat))));
  float ink = engraved(lat, px, 0.9 * uScale);
  float breath = 0.04 * sin(uTime * 1.3 + vWhose);
  float a = (0.5 + breath + 0.2 * glow + 0.34 * ink) * mix(0.09, 1.0, front) * (1.0 - 0.5 * uPicked * (1.0 - glow));
  a = min(1.0, a * (1.0 + 0.25 * band(v.y)));
  vec3 col = mix(uGo, vec3(1.0, 0.98, 0.92), (0.1 * ink + 0.22 * band(v.y)) * front);
  frag = vec4(col * a, a);
}
`;
