// Skill audit, phase 2 (2026-11-29): blind second-read batches (at most 20) for every proposed move and
// every "outside" verdict. Neither the current nor the proposed skill is shown; the reader gets the
// section-wide card, since a move can cross domains.
// Usage: node scripts/bank/skill-audit/prep-second-read.mjs <all.jsonl> <pilot-verdicts.jsonl> <reader-verdict-dir>... --out <dir>
//          [--skip-dir <second-read-verdicts-dir>] [--prefix s2]
// --skip-dir leaves out questions that already have a second read; --prefix names a later wave's batches.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const out = opt("--out");
const prefix = opt("--prefix") ?? "s";
const [allFile, pilotFile, ...rest] = args.slice(0, args.indexOf("--out"));
const jl = (f) =>
  readFileSync(f, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
const all = new Map(jl(allFile).map((q) => [q.id, q]));
const pick = new Map(); // id -> proposed skill (or "outside")
for (const r of jl(pilotFile)) pick.set(r.id, r.proposed_skill);
for (const d of rest)
  for (const f of readdirSync(d)
    .filter((f) => f.endsWith(".jsonl"))
    .sort())
    for (const v of jl(join(d, f))) pick.set(v.id, v.skill);
function lean(v) {
  if (Array.isArray(v)) return v.map(lean);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v)
        .filter(([k]) => k !== "samples")
        .map(([k, x]) => [k, lean(x)])
    );
  return v;
}
const done = new Set();
if (opt("--skip-dir"))
  for (const f of readdirSync(opt("--skip-dir")).filter((f) => f.endsWith(".jsonl")))
    for (const v of jl(join(opt("--skip-dir"), f))) done.add(v.id);
const need = [...pick]
  .filter(([id, s]) => all.has(id) && s !== all.get(id).current_skill && !done.has(id))
  .map(([id]) => all.get(id));
const rank = (id) => createHash("sha256").update(`karman-audit-second:${id}`).digest("hex");
mkdirSync(out, { recursive: true });
const index = [];
for (const [sub, tag] of [
  ["reading", "rw"],
  ["math", "math"],
]) {
  const list = need
    .filter((q) => q.subject === sub)
    .sort((a, b) => rank(a.id).localeCompare(rank(b.id)));
  for (let i = 0; i * 20 < list.length; i++) {
    const name = `${prefix}${tag}-${String(i + 1).padStart(3, "0")}`;
    const batch = list
      .slice(i * 20, (i + 1) * 20)
      .map(({ current_skill, tag_decided_by, subject, pool, ...b }) => lean(b));
    writeFileSync(
      join(out, `${name}.jsonl`),
      batch.map((q) => JSON.stringify(q)).join("\n") + "\n"
    );
    index.push({ name, n: batch.length });
  }
}
writeFileSync(join(out, "index.json"), JSON.stringify(index));
console.log(
  "questions",
  need.length,
  "batches",
  index.length,
  index.filter((b) => b.name.includes("rw-")).length,
  "rw /",
  index.filter((b) => b.name.includes("math-")).length,
  "math"
);
