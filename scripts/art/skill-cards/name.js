// The skill's name under its card, cast in the metal of its level: letters with a rounded edge and a side of their own, lit
// by the same room as the card. It changes metal with the card (founder, 2026-12-25): going up, the card's landing strikes
// it and the new metal runs out white-hot from the middle to both ends; going down, its shine goes and the lower metal
// comes through from the top, some letters before others.
const NAME = `${COMMON}
uniform vec2 uNameAt, uNameSize, uPx; uniform vec3 uF0, uF1; uniform float uRough0, uRough1, uTurned, uUp, uLit, uSeen, uTilt; uniform sampler2D uName;
vec4 W_(vec2 u){ return any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.))) ? vec4(0.) : texture(uName, u); }
void main(){
  vec2 q = gl_FragCoord.xy - uNameAt; q = vec2(q.x * cos(uTilt) + q.y * sin(uTilt), q.y * cos(uTilt) - q.x * sin(uTilt));
  vec2 u = q / uNameSize + .5; u.y = 1. - u.y; if (u.x < -.02 || u.x > 1.02 || u.y < -.1 || u.y > 1.2) discard;
  vec2 e = 1. / uPx; vec4 m = W_(u); float on = smoothstep(.35, .65, m.g);
  vec2 g = vec2(W_(u - vec2(e.x * 1.5, 0.)).r - W_(u + vec2(e.x * 1.5, 0.)).r, W_(u + vec2(0., e.y * 1.5)).r - W_(u - vec2(0., e.y * 1.5)).r);
  vec2 p = u * uPx / 150.; /* about one a letter */
  float far, k, hot = 0., dead = 0.;
  if (uUp > .5) {
    far = length((u - .5) * vec2(2., .5)) + (vn(p * 1.7) - .5) * .16; float run = uTurned * 1.75 - .12, past = run - far;
    k = smoothstep(-.02, .05, past); hot = k * exp(-max(past, 0.) * 4.2) * smoothstep(1., .8, uTurned) + smoothstep(-.22, 0., past) * (1. - k) * .55 * step(.001, uTurned) * smoothstep(1., .8, uTurned);
  } else {
    far = u.y * .5 + vn(p * vec2(1.1, .35)) * .5; float run = uTurned * 1.6 - .3; k = smoothstep(-.16, .16, run - far); dead = 4. * k * (1. - k);
  }
  vec3 F = mix(uF0, uF1, k); float rough = mix(uRough0, uRough1, k) + dead * .3;
  vec3 n = normalize(vec3(g * 5.2 + (u - .5) * vec2(.55, -.25), 1.)); float grain = vn(p * vec2(130., 17.)) - .5; n = normalize(n + vec3(0., grain, 0.) * .035);
  vec3 d = reflect(vec3(0., 0., -1.), n); float dif = max(dot(n, LD), 0.);
  vec3 c = (studio(d, rough) * 1.35 + vec3(1., .93, .84) * (dif * .42 + .12)) * F * mix(vec3(1.), F, .35) * (1. - dead * .45);
  float side = 0.; for (int i = 1; i <= 7; i++) side = max(side, smoothstep(.35, .65, W_(u - vec2(0., e.y * float(i) * 1.2)).g)); /* the letters' thickness, seen from a little above */
  vec3 s = F * .15; c = mix(s, c, on) * uTint * uLit;
  c += mix(uF1 * uF1 * 1.1, uF1 * .5 + .9, sq(hot)) * hot * 2.6 * mix(.45, 1., on);
  float a = max(on, side) * uSeen; c = c / (1. + c * .32); o = vec4(pow(c, vec3(1. / 2.05)) * a, a);
}`;
/** Each level's own metal and how rough it is, as on the cards (shader.js): the first is a skill not started. */
const CAST = [
  [[0.4, 0.47, 0.64], 0.3],
  [[1, 0.55, 0.29], 0.3],
  [[0.9, 0.93, 0.97], 0.15],
  [[1, 0.68, 0.24], 0.12],
  [[0.93, 0.955, 1], 0.075],
];
let nameProg;
/** The name `id`: the middle of its first line at x, y from the top left, its letters `em` high but never wider in all than
    `most`; `turned` (0 to 1) of the way from one level's metal to the other's. */
function drawName(id, { x, y, em, most, from, to, turned, lit, seen, tilt, tint }, time) {
  const f = held.get(nameId(id));
  if (!f || seen <= 0) return;
  f.used = ++used;
  nameProg ??= prog(NAME);
  const { p, u } = nameProg,
    z = Math.min(em / f.em, most / f.across);
  gl.useProgram(p);
  gl.bindVertexArray(triV);
  gl.uniform2f(u("uNameAt"), x, canvas.height - (y + (f.h / 2 - f.em * 0.6) * z));
  gl.uniform2f(u("uNameSize"), f.w * z, f.h * z);
  gl.uniform2f(u("uPx"), f.w, f.h);
  gl.uniform3fv(u("uF0"), CAST[from][0]);
  gl.uniform3fv(u("uF1"), CAST[to][0]);
  gl.uniform3fv(u("uTint"), tint);
  for (const [n, v] of Object.entries({
    uRough0: CAST[from][1],
    uRough1: CAST[to][1],
    uTurned: turned,
    uUp: +(to > from),
    uLit: lit,
    uSeen: seen,
    uTilt: tilt,
    uTime: time,
    uSweep: 2.2,
  }))
    gl.uniform1f(u(n), v);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, f[0]);
  gl.uniform1i(u("uName"), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
