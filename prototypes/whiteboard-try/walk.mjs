// Writes on the board with a shaky mouse, as a student would, and says what it read.
import { chromium } from "playwright"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url); const Ink = require("./engine.js"); const { shaky } = require("./test.js");
const out = process.argv[2]; const b = await chromium.launch(); const errs = [];
const page = await b.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: "light" });
page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await page.goto("file://" + new URL("./index.html", import.meta.url).pathname); await page.waitForTimeout(700);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
for (const [m, n] of [["off", "1-as-written"], ["own", "2-tidied"], ["neat", "3-neat"]]) { await page.click(`[data-m=${m}]`); await page.waitForTimeout(400); await shot(n); }
console.log("sample read:", await page.evaluate(() => board.read));
await page.click("#clear");
async function stroke(p) { await page.mouse.move(p[0].x, p[0].y); await page.mouse.down(); for (const q of p.slice(1)) await page.mouse.move(q.x, q.y); await page.mouse.up(); }
async function write(text, x, y, size, bad = 1) { for (const c of text) { const up = c === "²", l = up ? "2" : c, s = up ? size * 0.6 : size; const st = shaky(Ink.HAND[l].map(Ink.curve), s, bad).map((k) => k.map((p) => ({ x: p.x - 300 + x, y: p.y - 300 + y - (up ? size * 0.3 : 0) + Math.sin(x / 40) * 5 }))); for (const k of st) await stroke(k); x += s * (Ink.METRIC[l].w + 0.32); } }
await write("3x=24", 330, 330, 46); await write("x=8", 330, 425, 46); await write("5x=40", 330, 520, 46); await write("x²+4x-5", 700, 330, 46);
await page.waitForTimeout(900); console.log("written read:", await page.evaluate(() => board.read));
for (const [m, n] of [["off", "4-own-as-written"], ["own", "5-own-tidied"], ["neat", "6-own-neat"]]) { await page.click(`[data-m=${m}]`); await page.waitForTimeout(400); await shot(n); }
const n0 = await page.evaluate(() => board.count); await page.click("#undo"); const n1 = await page.evaluate(() => board.count); await page.click("#undo"); console.log("undo:", n0, n1, await page.evaluate(() => board.count));
await page.click("[data-k=geometry]"); await page.click("[data-m=own]"); await page.click("#clear");
const wob = (pts, a = 3) => { const p = Ink.resample(Ink.curve(pts.flatMap((q) => [q, q])), 70); return p.map((q, i) => ({ x: q.x + a * Math.sin(i / 2.6), y: q.y + a * Math.cos(i / 3.1) })); };
await page.click("[data-m=off]"); await shot("7-blank"); await page.click("[data-m=own]");
await stroke(wob([[480, 640], [690, 634], [696, 380], [486, 632]])); console.log("shape 1:", JSON.stringify(await page.evaluate(() => board.shapes)));
await stroke(wob([[668, 636], [668, 610], [692, 611]], 1)); await stroke(wob([[528, 636], [522, 612], [508, 606]], 1));
await write("10", 540, 455, 40); await write("6", 575, 665, 40); await write("x", 712, 490, 40);
await stroke(Array.from({ length: 60 }, (_, i) => ({ x: 950 + 90 * Math.cos(i / 9.2) + 4 * Math.sin(i / 3), y: 500 + 84 * Math.sin(i / 9.2) + 4 * Math.cos(i / 2.3) }))); await stroke(wob([[950, 502], [1034, 494]], 2));
await page.waitForTimeout(900); console.log("shapes:", (await page.evaluate(() => board.shapes)).map((s) => s.type + (s.square ? " square" : "")).join(", "), "| read:", await page.evaluate(() => board.read)); await shot("8-geometry");
const before = await page.evaluate(() => board.count); await stroke([...Array(6)].flatMap((_, i) => Ink.resample([{ x: i % 2 ? 745 : 705, y: 495 + i * 5 }, { x: i % 2 ? 705 : 745, y: 500 + i * 5 }], 8))); console.log("scratch out x:", before, "->", await page.evaluate(() => board.count));
await page.click(".choices button:nth-child(2)", { force: true }); console.log("tap answer:", await page.evaluate(() => document.querySelector("[aria-checked=true]")?.textContent));
for (const [w, h, s, n] of [[390, 780, "light", "9-phone"], [720, 800, "dark", "10-pane-dark"]]) { const q = await b.newPage({ viewport: { width: w, height: h }, colorScheme: s }); await q.goto(page.url()); await q.waitForTimeout(600); console.log(n, "sideways:", await q.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await q.screenshot({ path: `${out}/${n}.png` }); }
console.log("errors:", errs); await b.close();
