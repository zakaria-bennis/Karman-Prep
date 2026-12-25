// The level's word under a card, cast in that level's metal: letters with a rounded edge and a side of their own, lit by
// the same room as the card.
const WORD_W = 1024,
  WORD_H = 224;
const WORDS = ["", "BRONZE", "SILVER", "GOLD", "PLATINUM"];
const WORD = `${COMMON}
uniform vec2 uWordAt, uWordSize; uniform vec3 uF0; uniform float uRough, uLit, uSeen; uniform sampler2D uWord;
vec4 W_(vec2 u){ return any(lessThan(u, vec2(0.))) || any(greaterThan(u, vec2(1.))) ? vec4(0.) : texture(uWord, u); }
void main(){
  vec2 u = (gl_FragCoord.xy - uWordAt) / uWordSize + .5; u.y = 1. - u.y; if (u.x < -.02 || u.x > 1.02 || u.y < -.1 || u.y > 1.2) discard;
  vec2 e = vec2(1. / ${WORD_W}., 1. / ${WORD_H}.); vec4 m = W_(u); float on = smoothstep(.35, .65, m.g);
  vec2 g = vec2(W_(u - vec2(e.x * 1.5, 0.)).r - W_(u + vec2(e.x * 1.5, 0.)).r, W_(u + vec2(0., e.y * 1.5)).r - W_(u - vec2(0., e.y * 1.5)).r);
  vec3 n = normalize(vec3(g * 5.2 + (u - .5) * vec2(.55, -.25), 1.)); float grain = vn(u * vec2(900., 26.)) - .5; n = normalize(n + vec3(0., grain, 0.) * .035);
  vec3 v = vec3(0., 0., 1.), d = reflect(-v, n); float dif = max(dot(n, LD), 0.);
  vec3 c = studio(d, uRough) * uF0 * 1.35 + uF0 * dif * .30 + uF0 * .05;
  float side = 0.; for (int i = 1; i <= 7; i++) side = max(side, smoothstep(.35, .65, W_(u - vec2(0., e.y * float(i) * 1.5)).g)); /* the letters' thickness, seen from a little above */
  vec3 s = uF0 * mix(.10, .20, smoothstep(.9, .1, u.y)); c = mix(s, c, on); float a = max(on, side) * uSeen; c *= uTint * uLit; c = c / (1. + c * .32); o = vec4(pow(c, vec3(1. / 2.05)) * a, a);
}`;
/** Each metal's own color and how rough it is, as on the cards (shader.js). */
const CAST = [
  null,
  [[1, 0.55, 0.29], 0.3],
  [[0.9, 0.93, 0.97], 0.15],
  [[1, 0.7, 0.25], 0.12],
  [[0.93, 0.955, 1], 0.075],
];
let wordProg;
const wordMade = [];
const wordFont = new FontFace("Young", `url(${base}young-serif.woff2)`);
const wordReady = wordFont.load().then(
  (f) => void document.fonts.add(f),
  () => {}
);
function wordOf(level) {
  if (wordMade[level]) return wordMade[level];
  const c = document.createElement("canvas");
  c.width = WORD_W;
  c.height = WORD_H;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  x.font = "150px Young, serif";
  x.letterSpacing = "10px";
  const wide = x.measureText(WORDS[level]).width;
  const z = Math.min(1, (WORD_W - 40) / wide);
  x.translate(WORD_W / 2 + 5, 168);
  x.scale(z, z);
  x.fillText(WORDS[level], 0, 0);
  const px = x.getImageData(0, 0, WORD_W, WORD_H).data,
    n = WORD_W * WORD_H,
    far = new Float32Array(n),
    out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) far[i] = px[i * 4 + 3] > 127 ? 1e9 : 0;
  edt(far, WORD_W, WORD_H);
  for (let i = 0; i < n; i++) {
    const u = Math.min(1, Math.sqrt(far[i]) / 9);
    out[i * 4] = 255 * Math.sqrt(1 - (1 - u) ** 2);
    out[i * 4 + 1] = px[i * 4 + 3];
    out[i * 4 + 3] = 255;
  }
  return (wordMade[level] = { t: tex(out, WORD_W, WORD_H), wide: (wide * z) / WORD_W });
}
/** The word, its middle at x, y from the top left, its letters `across` pixels wide. */
function drawWord(level, { x, y, across, lit = 1, seen = 1, tint = [1, 1, 1] }, time) {
  const w = wordOf(level),
    size = across / w.wide;
  wordProg ??= prog(WORD);
  gl.useProgram(wordProg.p);
  gl.bindVertexArray(triV);
  gl.uniform2f(wordProg.u("uWordAt"), x, canvas.height - y);
  gl.uniform2f(wordProg.u("uWordSize"), size, (size * WORD_H) / WORD_W);
  gl.uniform3fv(wordProg.u("uF0"), CAST[level][0]);
  gl.uniform1f(wordProg.u("uRough"), CAST[level][1]);
  gl.uniform1f(wordProg.u("uLit"), lit);
  gl.uniform1f(wordProg.u("uSeen"), seen);
  gl.uniform1f(wordProg.u("uTime"), time);
  gl.uniform1f(wordProg.u("uSweep"), 2.2);
  gl.uniform3fv(wordProg.u("uTint"), tint);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, w.t);
  gl.uniform1i(wordProg.u("uWord"), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
