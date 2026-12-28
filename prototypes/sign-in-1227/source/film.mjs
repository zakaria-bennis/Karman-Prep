// node film.mjs in|up first last [step] : the way in, one picture at a time, from the home page's own view.
// in: over the lane, round to the cabin's side window, through one pane of it, and round again to face the big window: one unbroken move (pictures 0 to 112), then birds cross (to 196).
// up: to the open front door (pictures 0 to 60).
import { open } from "./shoot.mjs"; import { SETS } from "./sets.mjs"; import fs from "fs";
const [, , page, a, b, step = 1] = process.argv; const O = `/tmp/karman-mock/f-${page}/`; fs.mkdirSync(O, { recursive: true });
const [site, v] = SETS[page === "in" ? "room" : "two"], o = v[page].wide; const s = await open(site);
const size = { w: +(process.env.FW ?? 960), h: +(process.env.FH ?? 526), day: 0 }, ease = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t));
const h = await s.page.evaluate(() => { const h = window.m.homeCam(0), g = window.m.site; const f = (p) => [(p[0] - g.x) * 40, (p[1] - g.z) * 40, (p[2] + g.y) * 40]; return { eye: f(h.eye), at: f(h.at) }; }); // in metres from our door
const sub = (a, b) => a.map((x, i) => x - b[i]), len = (a) => Math.hypot(...a), norm = (a) => a.map((x) => x / len(a)), mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
/** A smooth curve through points, walked by its length. */
function curve(P) { const Q = [sub(P[0].map((x) => 2 * x), P[1]), ...P, sub(P.at(-1).map((x) => 2 * x), P.at(-2))], out = [];
  for (let i = 1; i < Q.length - 2; i++) { const p = Q.slice(i - 1, i + 3), t = [0]; for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.sqrt(len(sub(p[k], p[k - 1]))); const L = (a, b, ta, tb, t) => mix(a, b, (t - ta) / (tb - ta));
    for (let k = 0; k < 400; k++) { const u = t[1] + (t[2] - t[1]) * k / 400; const A = [0, 1, 2].map((j) => L(p[j], p[j + 1], t[j], t[j + 1], u)), B = [0, 1].map((j) => L(A[j], A[j + 1], t[j], t[j + 2], u)); out.push(L(B[0], B[1], t[1], t[2], u)); } }
  out.push(P.at(-1)); const S = [0]; for (let i = 1; i < out.length; i++) S[i] = S[i - 1] + len(sub(out[i], out[i - 1])); const T = S.at(-1); return { left: (p) => { let b = 0; out.forEach((q, i) => { if (len(sub(q, p)) < len(sub(out[b], p))) b = i; }); return T - S[b]; }, at: (r) => { const g = T - r; let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; S[m] <= g ? (lo = m) : (hi = m); } return mix(out[lo], out[hi], Math.min(1, Math.max(0, (g - S[lo]) / (S[hi] - S[lo] || 1)))); }, T }; }
/** Goes through every key without ever turning back between two of them. */
function keyed(K) { const d = K.slice(1).map((k, i) => (k[1] - K[i][1]) / (k[0] - K[i][0])), m = K.map((_, i) => (i === 0 || i === K.length - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])));
  return (x) => { let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; const w = K[i + 1][0] - K[i][0], t = Math.min(1, Math.max(0, (x - K[i][0]) / w)); return K[i][1] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * w * t * (1 - t) ** 2 + K[i + 1][1] * t * t * (3 - 2 * t) + m[i + 1] * w * t * t * (t - 1); }; }
const end = o.off[0], d0 = norm(sub(h.at, h.eye)), d1 = norm(sub(o.off[1], end)); let eyeAt, dirAt, N;
if (page === "in") { N = 112; const door = [3.32, 1.27, -2.05], c = curve([h.eye, [31, 13, 92], [17, 4.6, 22], [9.4, 2.35, 2.2], [5.6, 1.5, -1.45], door, [1.5, 1.5, -1.55], end]);
  const lg = (r) => Math.log(r + 1.5), K = [[0, lg(c.T)], [14, lg(c.T * .90)], [48, lg(62)], [62, lg(c.left([9.4, 2.35, 2.2]))], [84, lg(c.left(door))], [112, lg(0)]], k = keyed(K); eyeAt = (i) => c.at(Math.exp(k(i)) - 1.5);
  const raw = (i) => { const e = eyeAt(i), look = norm(sub([-1.6, 1.42, -2.5], e)), q = ease((i - 78) / 27), w = ease(i / 46); return norm(mix(norm(mix(d0, look, w)), d1, q)); }; dirAt = (i) => { let s = [0, 0, 0], W = 0; for (let k = -5; k <= 5; k++) { const w = Math.exp(-k * k / 9); s = s.map((x, j) => x + raw(Math.min(N, Math.max(0, i + k)))[j] * w); W += w; } const m = norm(s); return i <= 5 ? norm(mix(d0, m, i / 5)) : i >= N - 5 ? norm(mix(d1, m, (N - i) / 5)) : m; }; }
else { N = 60; const way = (t) => ease(t) * .55 + (1 - (1 - t) ** 3) * .45 * Math.min(1, t * 4), u = (i) => way(Math.min(1, i / N)); eyeAt = (i) => [h.eye[0] + (end[0] - h.eye[0]) * u(i), h.eye[1] + (end[1] - h.eye[1]) * (1 - (1 - u(i)) ** 1.35), h.eye[2] + (end[2] - h.eye[2]) * u(i)]; dirAt = (i) => { const d = norm(mix(d0, d1, u(i))); d[1] -= Math.sin(Math.PI * u(i)) * .10; return d; }; }
if (process.env.SAY) { for (let i = 0; i <= N; i += 4) console.log(i, eyeAt(i).map((x) => x.toFixed(1)).join(" "), "|", dirAt(i).map((x) => x.toFixed(2)).join(" ")); if (process.env.SAY === "only") { await s.close(); process.exit(); } }
for (let i = +a; i <= +b; i += +step) { const t = Math.min(N, i), e = eyeAt(t), d = dirAt(t);
  await s.draw({ off: [e, e.map((x, k) => x + d[k])], fov: 44 + (o.fov - 44) * ease(i / N), ...size, time: 40 + i / 24, lift: ease((i / N - .05) / .5), ...(page === "in" && i > 88 ? { birds: (i - 98) / 24 } : {}) }, `${O}${String(i).padStart(3, "0")}.png`); }
await s.close();
