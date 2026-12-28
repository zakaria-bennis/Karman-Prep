// node shoot.mjs jobs.mjs  : draws each job's picture with the mock's world. Serves the repo's public folder and /w.
import { createRequire } from "module"; import http from "http"; import fs from "fs"; import path from "path";
const require = createRequire("/home/user/Karman-Prep/"); const { chromium } = require("playwright");
const W = "/tmp/karman-mock/w";
export async function open(site, size = { width: 400, height: 300 }) {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") { r.setHeader("content-type", "text/html"); return r.end(`<canvas id=c></canvas><script src=/w/mock.js></script>`); }
    const f = u.startsWith("/w/") ? path.join(W, u.slice(3)) : path.join("/home/user/Karman-Prep/public", u); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.end(b); }); }).listen(0);
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: size }); p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && !/GPU stall|404/.test(m.text()) && console.log(m.text().slice(0, 1500))); p.on("pageerror", (e) => console.log(String(e).slice(0, 800)));
  await p.goto(`http://localhost:${srv.address().port}/`); await p.evaluate(async (s) => { window.m = await window.make(document.getElementById("c"), s); }, site);
  return { page: p, async close() { await b.close(); srv.close(); },
    async draw(o, file) { const d = await p.evaluate((o) => { if (o.local) { const v = (a) => window.m.local(...a).toArray(); o.eye = v(o.local[0]); o.at = v(o.local[1]); } if (o.turned) { const t = window.m.site.turn, c = Math.cos(t), n = Math.sin(t); const v = ([x, y, z]) => window.m.local(c * x + n * z, y + window.m.site.up, -n * x + c * z).toArray(); o.eye = v(o.turned[0]); o.at = v(o.turned[1]); } if (o.off) { const s = window.m.site, k = window.m.site.village ? 1 / 40 : 1 / 22; const f = (a) => [s.x + a[0]*k, s.z + a[1]*k, -s.y + a[2]*k]; o.eye = f(o.off[0]); o.at = f(o.off[1]); } if (o.home !== undefined) Object.assign(o, window.m.homeCam(o.home)); window.m.draw(o); return document.getElementById("c").toDataURL("image/png"); }, o); fs.writeFileSync(file, Buffer.from(d.split(",")[1], "base64")); } };
}
