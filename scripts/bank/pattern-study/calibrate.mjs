// Pattern study (2026-11-29): calibrates the automatic checker. Runs check-question.mjs logic on a
// 10% sample of real questions and on the old generated sample, and writes how often each item passes
// for each, so a reviewer knows which fails matter (an item real questions fail 15% of the time is a
// hint, not a gate). Usage: node scripts/bank/pattern-study/calibrate.mjs <dump-dir> <out.md>
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join } from "node:path";

const [dumpDir, out] = process.argv.slice(2);
const tmp = join(dumpDir, "real-10pct.jsonl");
const lines = readFileSync(join(dumpDir, "real.jsonl"), "utf8").trim().split("\n");
writeFileSync(
  tmp,
  lines
    .filter(
      (l) =>
        parseInt(createHash("md5").update(JSON.parse(l).id).digest("hex").slice(0, 4), 16) % 10 ===
        0
    )
    .join("\n")
);
const run = (f) =>
  JSON.parse(
    execFileSync("node", [new URL("./check-question.mjs", import.meta.url).pathname, f, "--json"], {
      maxBuffer: 1 << 28,
    }).toString()
  );
const sets = { real: run(tmp), generated: run(join(dumpDir, "gen.jsonl")) };
const S = {};
const scores = {};
for (const [k, j] of Object.entries(sets)) {
  scores[k] = { rw: [], math: [] };
  for (const r of j.results) {
    if (r.error) continue;
    scores[k][r.skill.startsWith("m-") ? "math" : "rw"].push(r.score);
    for (const i of r.items) {
      const key = i.item.replace(
        /(this skill always has|\(this skill (has none|never has one)\)).*/,
        "$1"
      );
      S[key] ??= {};
      S[key][k] ??= [0, 0];
      S[key][k][1]++;
      if (i.pass) S[key][k][0]++;
    }
  }
}
const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : "–");
const allPass = (a) =>
  a.length ? Math.round((100 * a.filter((x) => x === 1).length) / a.length) + "%" : "–";
const pc = (v) => (v ? `${Math.round((100 * v[0]) / v[1])}% of ${v[1]}` : "–");
let md = `# Automatic checker: calibration\n\nMade by \`calibrate.mjs\`: the checker run on a 10% sample of real questions (${sets.real.results.length}) and on the old generated sample (${sets.generated.results.length}).\nAn item real questions pass under 90% of the time is a **hint**, not a gate.\n\n| Set | RW median score | RW all items pass | Math median score | Math all items pass |\n|---|---|---|---|---|\n`;
for (const k of Object.keys(sets))
  md += `| ${k} | ${med(scores[k].rw)} | ${allPass(scores[k].rw)} | ${med(scores[k].math)} | ${allPass(scores[k].math)} |\n`;
md += `\n| Item | Real pass | Generated pass | Use as |\n|---|---|---|---|\n`;
for (const [k, v] of Object.entries(S)) {
  const r = v.real ? v.real[0] / v.real[1] : 1;
  md += `| ${k} | ${pc(v.real)} | ${pc(v.generated)} | ${r >= 0.97 ? "gate" : r >= 0.9 ? "strong hint" : "hint"} |\n`;
}
writeFileSync(out, md);
console.log("wrote", out);
