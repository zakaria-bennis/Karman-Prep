// Explanations pass: what each batch needs next (read only, from the files).
//   node scripts/bank/explanations/status.mjs [skill...]
// States: write (no proposals), check (proposals, no verdicts), rewrite (failures, no r-batch
// proposals), recheck (r-batch written, not checked), done. "Running" agents are not visible here:
// a batch in progress shows as write or check until its file lands.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const has = (p) => existsSync(join(DATA, p));
const lines = (p) =>
  has(p)
    ? readFileSync(join(DATA, p), "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const skills = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(join(DATA, ".work")).sort();
for (const s of skills) {
  if (!has(`.work/${s}/index.json`)) continue;
  const idx = JSON.parse(readFileSync(join(DATA, ".work", s, "index.json"), "utf8"));
  const out = [];
  for (const { batch } of idx) {
    let st;
    if (!has(`proposals/${s}/${batch}.jsonl`)) st = "write";
    else if (!has(`checks/${s}/${batch}.jsonl`)) st = "check";
    else {
      const fails = lines(`checks/${s}/${batch}.jsonl`).filter(
        (c) => c.verdict !== "pass" && c.verdict !== "agree_flag" && c.verdict !== "key_doubt"
      ).length;
      if (!fails) st = "done";
      else if (!has(`.work/${s}/${batch}r.write.json`)) st = `rewrite(${fails})`;
      else if (!has(`proposals/${s}/${batch}r.jsonl`)) st = "write-r";
      else if (!has(`checks/${s}/${batch}r.jsonl`)) st = "check-r";
      else st = "done";
    }
    out.push(`${batch}:${st}`);
  }
  console.log(`${s}  ${out.join(" ")}`);
}
