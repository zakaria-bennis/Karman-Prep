// Skill audit, phase 2 (2026-11-29): blind second-read batches (at most 20) for every proposed move and
// every "outside" verdict. Neither the current nor the proposed skill is shown; the reader gets the
// section-wide card, since a move can cross domains.
// Usage: node scripts/bank/skill-audit/prep-second-read.mjs <all.jsonl> <pilot-verdicts.jsonl> <reader-verdict-dir>... --out <dir>
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const args = process.argv.slice(2);
const out = args[args.indexOf("--out") + 1];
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
const need = [...pick]
  .filter(([id, s]) => all.has(id) && s !== all.get(id).current_skill)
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
    const name = `s${tag}-${String(i + 1).padStart(3, "0")}`;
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
  index.filter((b) => b.name.startsWith("srw")).length,
  "rw /",
  index.filter((b) => b.name.startsWith("smath")).length,
  "math"
);
