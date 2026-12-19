// Explanations pass (2026-11-29). After a batch is checked, makes the one-rewrite round for the
// records that failed: .work/<skill>/<batch>r.{write,solve,keys}.json, holding only those questions,
// with the last attempt and the checker's and automatic problems attached for the writer.
// The rewrite is checked by a fresh checker that solves blind again.
//   node scripts/bank/explanations/rewrite-batch.mjs <skill> <batch>
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

const HERE = "scripts/bank/explanations";
// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const [skill, batch] = process.argv.slice(2);
const jsonl = (f) =>
  existsSync(f)
    ? readFileSync(f, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const props = jsonl(join(DATA, "proposals", skill, `${batch}.jsonl`));
const checks = new Map(jsonl(join(DATA, "checks", skill, `${batch}.jsonl`)).map((c) => [c.id, c]));
const auto = new Map(
  execFileSync(
    "npx",
    ["tsx", join(HERE, "check-auto.ts"), skill, join(DATA, "proposals", skill, `${batch}.jsonl`)],
    {
      encoding: "utf8",
    }
  )
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .map((r) => [r.id, r])
);
const write = new Map(
  JSON.parse(readFileSync(join(DATA, ".work", skill, `${batch}.write.json`), "utf8")).map((q) => [
    q.id,
    q,
  ])
);
const solve = new Map(
  JSON.parse(readFileSync(join(DATA, ".work", skill, `${batch}.solve.json`), "utf8")).map((q) => [
    q.id,
    q,
  ])
);
// orchestrator overrides for first-check failures that were the checker's own misreading
const passedFirst = new Set(
  jsonl(join(DATA, "overrides.jsonl"))
    .filter((o) => o.status === "passed_first")
    .map((o) => o.id)
);
const redo = [];
for (const p of props) {
  const c = checks.get(p.id);
  const a = auto.get(p.id);
  const flagged = (p.flags ?? []).some((f) => ["wrong_key", "broken", "image"].includes(f.type));
  // a flag the checker agrees with goes to the founder; a doubted key goes to the founder
  if (flagged && c?.verdict === "agree_flag") continue;
  if (c?.verdict === "key_doubt") continue;
  const ok = (c?.verdict === "pass" || passedFirst.has(p.id)) && a?.ok;
  if (ok) continue;
  redo.push({
    ...write.get(p.id),
    last_attempt: {
      explanation: p.explanation,
      hint: p.hint,
      figure: p.figure ?? null,
      flags: p.flags ?? [],
    },
    problems: [
      ...(c?.problems ?? [c ? `checker verdict ${c.verdict}` : "not checked"]),
      ...(a?.problems ?? []),
    ],
  });
}
const name = `${batch}r`;
if (!redo.length) {
  console.log(`${skill} ${batch}: nothing to rewrite`);
  process.exit(0);
}
writeFileSync(join(DATA, ".work", skill, `${name}.write.json`), JSON.stringify(redo, null, 1));
writeFileSync(
  join(DATA, ".work", skill, `${name}.solve.json`),
  JSON.stringify(
    redo.map((q) => solve.get(q.id)),
    null,
    1
  )
);
writeFileSync(
  join(DATA, ".work", skill, `${name}.keys.json`),
  JSON.stringify(
    redo.map((q) => ({ id: q.id, key: q.key })),
    null,
    1
  )
);
console.log(`${skill} ${batch}: ${redo.length} to rewrite as ${name}`);
