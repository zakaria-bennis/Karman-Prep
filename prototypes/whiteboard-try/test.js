// How well the engine reads shaky mouse writing: made-up hands, so real ones will be harder.
const Ink = require("./engine.js");
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); const g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
function shaky(strokes, size, bad) {
  const slant = g() * 0.28 * bad, turn = g() * 0.2 * bad, sx = 1 + g() * 0.35 * bad;
  return strokes.map((s) => {
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6], dx = g() * 0.06 * bad, dy = g() * 0.06 * bad;
    return Ink.resample(s, 34).map((p, i) => {
      let x = (p.x * sx + (0.5 - p.y) * slant + dx) + 0.045 * bad * (Math.sin(i / 3 + ph[0]) + 0.6 * Math.sin(i / 1.4 + ph[1]));
      let y = p.y + dy + 0.045 * bad * (Math.cos(i / 2.7 + ph[2]) + 0.6 * Math.sin(i / 1.6 + ph[3]));
      return { x: 300 + size * (x * Math.cos(turn) - y * Math.sin(turn)) + g() * 0.8, y: 300 + size * (x * Math.sin(turn) + y * Math.cos(turn)) + g() * 0.8 };
    });
  });
}
module.exports = { shaky, rnd };
if (require.main === module) {
  for (const bad of [0.6, 1, 1.5]) {
    let ok = 0, n = 0, wrongSure = 0, unsure = 0; const miss = {};
    for (const l of Object.keys(Ink.HAND)) for (let i = 0; i < 40; i++) {
      const size = 34 + rnd() * 40; const r = Ink.read(shaky(Ink.HAND[l].map(Ink.curve), size, bad), size);
      n++; if (r.sure < 0.3) unsure++; if (r.label === l) ok++; else { if (r.sure >= 0.3) wrongSure++; miss[l + ">" + r.label] = (miss[l + ">" + r.label] ?? 0) + 1; }
    }
    console.log(`shakiness ${bad}: right ${((ok / n) * 100).toFixed(1)}%, left as written ${((unsure / n) * 100).toFixed(1)}%, wrongly changed ${((wrongSure / n) * 100).toFixed(1)}%`, Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 9).map((x) => x.join(":")).join(" "));
  }
  const S = { circle: Array.from({ length: 50 }, (_, i) => [0.5 + 0.5 * Math.cos(i / 7.8), 0.5 + 0.5 * Math.sin(i / 7.8)]), triangle: [[0, 1], [0, 1], [0.05, 0], [0.05, 0], [1.2, 1], [1.2, 1], [0, 1]], rectangle: [[0, 0], [0, 0], [1.5, 0], [1.5, 0], [1.5, 1], [1.5, 1], [0, 1], [0, 1], [0, 0]], line: [[0, 0], [1.3, 0.05]] };
  for (const bad of [0.5, 1]) { const out = {}; for (const [k, c] of Object.entries(S)) for (let i = 0; i < 60; i++) { const sh = Ink.shapeOf(shaky([Ink.curve(c)], 140 + rnd() * 120, bad * 0.6)[0], [], 44); const got = !sh ? "none" : sh.type === "poly" ? "poly" + sh.pts.length : sh.type; (out[k] ??= {})[got] = (out[k][got] ?? 0) + 1; } console.log("shapes", bad, JSON.stringify(out)); }
}
