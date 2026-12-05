// Before-and-after pairs for the report: one passed proposal per skill (up to N), old text from the
// snapshot beside the new. Writes <KARMAN_BANK_DATA>/explanations/SAMPLES.md.
//   node scripts/bank/explanations/samples.mjs [N=10]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const n = Number(process.argv[2] ?? 10);
const out = [
  "# Before and after: sample explanations (2026-11-29)",
  "",
  "One passed proposal per finished skill, beside the explanation live today. Proposals only: nothing is written to the bank.",
  "",
];
let k = 0;
for (const f of readdirSync(join(DATA, "final")).sort()) {
  if (k >= n) break;
  const skill = f.replace(".jsonl", "");
  const rows = readFileSync(join(DATA, "final", f), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  const pick = rows.filter((r) => r.status !== "gold" && r.figure)[3] ?? rows[0];
  if (!pick || !existsSync(join(DATA, ".snapshot", f.replace(".jsonl", ".json")))) continue;
  const q = JSON.parse(readFileSync(join(DATA, ".snapshot", `${skill}.json`), "utf8")).find(
    (x) => x.id === pick.id
  );
  out.push(
    `## ${skill} (${pick.id})`,
    "",
    "### Before",
    "",
    "```",
    q.explanation_text,
    "",
    `Hint: ${q.hint}`,
    "```",
    "",
    "### After",
    "",
    "```",
    pick.explanation,
    "",
    `Hint: ${pick.hint}`,
    "```",
    ""
  );
  if (pick.figure)
    out.push(
      "Figure (lesson format):",
      "",
      "```json",
      JSON.stringify(pick.figure, null, 1),
      "```",
      ""
    );
  k++;
}
writeFileSync(join(DATA, "SAMPLES.md"), out.join("\n"));
console.log(`SAMPLES.md: ${k} pairs`);
