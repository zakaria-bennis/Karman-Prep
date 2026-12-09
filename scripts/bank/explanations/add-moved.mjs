// Explanations pass: after skill moves, adds the questions now in a skill's snapshot but in none of
// its batches (and not gold) as one more batch (or more, 20 at most each), appended to index.json.
// Existing batches and their files are untouched.
//   node scripts/bank/explanations/add-moved.mjs <skill>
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
const [skill] = process.argv.slice(2);
const dir = join(DATA, ".work", skill);
const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
const have = new Set(index.flatMap((b) => b.ids));
const goldFile = join(DATA, "gold", `${skill}.jsonl`);
if (existsSync(goldFile))
  for (const l of readFileSync(goldFile, "utf8").split("\n").filter(Boolean))
    have.add(JSON.parse(l).id);
const snap = JSON.parse(readFileSync(join(DATA, ".snapshot", `${skill}.json`), "utf8"));
const fresh = snap.filter((q) => !have.has(q.id)).map((q) => q.id);
if (!fresh.length) {
  console.log(`${skill}: no new questions`);
  process.exit(0);
}
// make-batches writes every batch from scratch; run it into a temp skill name is overkill, so build
// the new batch files by reusing make-batches on a filtered snapshot copy
const tmp = `${skill}__moved`;
writeFileSync(
  join(DATA, ".snapshot", `${tmp}.json`),
  JSON.stringify(snap.filter((q) => fresh.includes(q.id)))
);
execFileSync("node", [join(HERE, "make-batches.mjs"), tmp], { stdio: "inherit" });
const tindex = JSON.parse(readFileSync(join(DATA, ".work", tmp, "index.json"), "utf8"));
let n = index.length;
for (const b of tindex) {
  const name = `b${String(++n).padStart(2, "0")}`;
  for (const kind of ["write", "solve", "keys"])
    writeFileSync(
      join(dir, `${name}.${kind}.json`),
      readFileSync(join(DATA, ".work", tmp, `${b.batch}.${kind}.json`))
    );
  index.push({ batch: name, ids: b.ids, added: "after skill moves 2026-11-30" });
  console.log(`${skill}: ${b.ids.length} moved-in questions as ${name}`);
}
writeFileSync(join(dir, "index.json"), JSON.stringify(index, null, 1));
execFileSync("rm", ["-rf", join(DATA, ".work", tmp), join(DATA, ".snapshot", `${tmp}.json`)]);
