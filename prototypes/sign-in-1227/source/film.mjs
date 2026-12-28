// node film.mjs in|up first last : the way in, one picture at a time, from the home page's own view to the cabin
import { open } from "./shoot.mjs"; import { SETS } from "./sets.mjs"; import fs from "fs";
const [, , page, a, b, step = 1] = process.argv; const O = `/tmp/karman-mock/f-${page}/`; fs.mkdirSync(O, { recursive: true });
const [site, v] = SETS.one; const s = await open(site); const o = v[page].wide; const N = 60; // 2.5 s at 24 a second
const ends = await s.page.evaluate((o) => { const h = window.m.homeCam(0), st = window.m.site, k = 1 / 40; const f = (a) => o.local ? window.m.local(...a).toArray() : [st.x + a[0] * k, st.z + a[1] * k, -st.y + a[2] * k]; const L = o.off ?? o.local; return { h, eye: f(L[0]), at: f(L[1]) }; }, o);
const norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }; const sub = (a, b) => a.map((x, i) => x - b[i]); const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const d0 = norm(sub(ends.h.at, ends.h.eye)), d1 = norm(sub(ends.at, ends.eye));
for (let i = +a; i <= +b; i += +step) { const t = i / N; const e = t < .4 ? 0 : 0; void e; const g = 1 - (1 - t) ** 3 * (1 + 0 * t); const u = t * t * (3 - 2 * t) * .55 + g * .45 * Math.min(1, t * 4); // leaves gently, settles softly
  const ez = 1 - (1 - u) ** 1.35; const eye = [ends.h.eye[0] + (ends.eye[0] - ends.h.eye[0]) * u, ends.h.eye[1] + (ends.eye[1] - ends.h.eye[1]) * ez, ends.h.eye[2] + (ends.eye[2] - ends.h.eye[2]) * u];
  const dip = Math.sin(Math.PI * u) * .10; const d = norm(mix(d0, d1, u)); d[1] -= dip; const lift = Math.min(1, Math.max(0, (t - .05) / .5));
  await s.draw({ eye, at: eye.map((x, k) => x + d[k]), fov: 44 + (o.fov - 44) * u, w: +(process.env.FW ?? 960), h: +(process.env.FH ?? 526), day: 0, time: 40 + i / 24, lift: lift * lift * (3 - 2 * lift) }, `${O}${String(i).padStart(3, "0")}.png`); }
await s.close();
