// node film.mjs one-in|one-up|two-in|two-up first last [step] : the way in, one picture at a time, from the home page's own view to the cabin.
// two-in goes to the open door (pictures 0 to 58) and on inside to the window (pictures 50 to 72, saved as i050 and so on); cut.mjs melts one into the other.
import { open } from "./shoot.mjs"; import { SETS } from "./sets.mjs"; import fs from "fs";
const [, , job, a, b, step = 1, part = "out"] = process.argv; const [idea, page] = job.split("-"); const O = `/tmp/karman-mock/f-${job}/`; fs.mkdirSync(O, { recursive: true });
const through = job === "two-in", inside = part === "in"; const [site, v] = SETS[inside ? "room" : idea]; const s = await open(site); const N = 60; // 2.5 s at 24 a second
const o = inside ? v.in.wide : through ? { off: [[0, 1.75, 1.3], [0, 1.6, -4]], fov: 50 } : v[page].wide;
const size = { w: +(process.env.FW ?? 960), h: +(process.env.FH ?? 526), day: 0 }; const ease = (t) => t * t * (3 - 2 * t);
if (inside) for (let i = +a; i <= +b; i += +step) { const t = (i - 50) / 22, r = (1 - t) ** 2.4; const [e, l] = o.turned; // still walking as the room appears, then settles at the window
  await s.draw({ ...o, turned: [[e[0] - .25 * r, e[1], e[2] + 1.5 * r], l], ...size, time: 40 + i / 24, lift: 1 }, `${O}i${String(i).padStart(3, "0")}.png`); }
else { const ends = await s.page.evaluate((o) => { const h = window.m.homeCam(0), st = window.m.site, k = 1 / 40; const f = (a) => [st.x + a[0] * k, st.z + a[1] * k, -st.y + a[2] * k]; return { h, eye: f(o.off[0]), at: f(o.off[1]) }; }, o);
const norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }; const sub = (a, b) => a.map((x, i) => x - b[i]); const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const d0 = norm(sub(ends.h.at, ends.h.eye)), d1 = norm(sub(ends.at, ends.eye));
for (let i = +a; i <= +b; i += +step) { const t = Math.min(1, i / (through ? 60 : N)); const way = (t) => ease(t) * .55 + (1 - (1 - t) ** 3) * .45 * Math.min(1, t * 4); let u = way(t); // leaves gently, settles softly
  if (through && i > 38) { const r = 1 - way(38 / 60), far = Math.hypot(...sub(ends.eye, ends.h.eye)) * 40; u = 1 - r * (.3 / far / r) ** (((i - 38) / 20) ** 1.25); if (process.env.SAY) console.log(i, (far * (1 - u)).toFixed(1), "m to go"); } // does not slow down for the door: walks on in
  const ez = 1 - (1 - u) ** 1.35; const eye = [mix([ends.h.eye[0]], [ends.eye[0]], u)[0], ends.h.eye[1] + (ends.eye[1] - ends.h.eye[1]) * ez, mix([ends.h.eye[2]], [ends.eye[2]], u)[0]];
  const d = norm(mix(d0, d1, u)); d[1] -= Math.sin(Math.PI * u) * .10; const lift = ease(Math.min(1, Math.max(0, (t - .05) / .5)));
  await s.draw({ eye, at: eye.map((x, k) => x + d[k]), fov: 44 + (o.fov - 44) * u, ...size, time: 40 + i / 24, lift }, `${O}${String(i).padStart(3, "0")}.png`); } }
await s.close();
