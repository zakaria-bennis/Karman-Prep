// Whole lines of algebra, written shakily: how many come back letter for letter, and how many are spoiled.
const Ink = require("./engine.js"), { shaky, rnd } = require("./test.js");
const LINES = ["3x+7=31", "3x=24", "x=8", "5x=40", "x²+4x-5=0", "2(x+3)=14", "y=2x-1", "6²+b²=10²", "4x-9=15", "a=36", "7x=28", "y=x²-3"];
let id = 1;
for (const bad of [0.6, 1]) {
  let whole = 0, n = 0, lettersOk = 0, all = 0, unsure = 0, up = 0; const off = {};
  for (let t = 0; t < 12; t++) for (const text of LINES) {
    let x = 100; const size = 38 + rnd() * 22, items = [];
    for (const c of text) { const u = c === "²", l = u ? "2" : c, s = u ? size * 0.6 : size * (0.9 + rnd() * 0.25); const dy = (rnd() - 0.5) * size * 0.2;
      for (const k of shaky(Ink.HAND[l].map(Ink.curve), s, bad)) items.push({ id: id++, raw: k.map((p) => ({ x: p.x - 300 + x, y: p.y - 300 + 200 + dy - (u ? size * 0.3 : 0) })) });
      x += s * (Ink.METRIC[l].w + 0.25 + rnd() * 0.15); }
    const got = Ink.compose(items, "neat", 44).letters, want = [...text].map((c) => (c === "²" ? "^2" : c)), read = got.map((g) => (g.up ? "^" : "") + g.label);
    if (process.argv[2] && read.join(" ") !== want.join(" ")) console.log(bad, text, "->", got.map((g) => (g.up ? "^" : "") + g.label + (g.sure < 0.3 ? "?" : "")).join(" "));
    n++; if (read.join(" ") === want.join(" ") && got.every((g) => g.sure >= 0.3)) whole++;
    if (read.length === want.length) want.forEach((w, i) => { all++; if (got[i].sure < 0.3) unsure++; else if (read[i] === w) lettersOk++; else off[w + ">" + read[i]] = (off[w + ">" + read[i]] ?? 0) + 1; }); else up++;
  }
  console.log(`shakiness ${bad}: whole lines perfect ${whole}/${n}, letters right ${((lettersOk / all) * 100).toFixed(1)}%, left as written ${((unsure / all) * 100).toFixed(1)}%, wrong ${(((all - lettersOk - unsure) / all) * 100).toFixed(1)}%, lines cut wrongly ${up}`, Object.entries(off).sort((a, b) => b[1] - a[1]).slice(0, 8).map((e) => e.join(":")).join(" "));
}
