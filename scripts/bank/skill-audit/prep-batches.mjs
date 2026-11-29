// Skill audit (2026-11-29): splits the drawn questions into blind reader batches by section. The current
// skill and how it was tagged are left out, so a reader decides before seeing the tag. Questions are
// shuffled with a seed so a batch mixes skills. Also writes one definitions file per section.
// Usage: node scripts/bank/skill-audit/prep-batches.mjs <questions.jsonl> <out-dir> [--size 90] [--seed s]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const [input, outDir] = args;
if (!input || !outDir) throw new Error("usage: prep-batches.mjs <questions.jsonl> <out-dir>");
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const SIZE = Number(opt("--size", "90"));
const SEED = opt("--seed", "karman-audit-batches-1");

const here = dirname(fileURLToPath(import.meta.url));
const defs = JSON.parse(readFileSync(join(here, "definitions.json"), "utf8"));
const qs = readFileSync(input, "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l));
mkdirSync(outDir, { recursive: true });

// Plotted sample points in a figure spec are thousands of numbers that bury the equation they draw:
// drop them, keep everything else (the latex, labels, points, table rows).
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

const rank = (id) => createHash("sha256").update(`${SEED}:${id}`).digest("hex");
const index = [];
for (const [subject, section, tag] of [
  ["reading", "Reading and Writing", "rw"],
  ["math", "Math", "math"],
]) {
  writeFileSync(
    join(outDir, `definitions-${tag}.json`),
    JSON.stringify(
      { rules: defs.rules, skills: defs.skills.filter((s) => s.section === section) },
      null,
      1
    )
  );
  const list = qs
    .filter((q) => q.subject === subject)
    .sort((a, b) => rank(a.id).localeCompare(rank(b.id)));
  for (let i = 0; i * SIZE < list.length; i++) {
    const batch = list.slice(i * SIZE, (i + 1) * SIZE).map((q) => {
      const { current_skill, tag_decided_by, subject: _s, pool: _p, ...blind } = q;
      return lean(blind);
    });
    const file = join(outDir, `${tag}-${String(i + 1).padStart(3, "0")}.jsonl`);
    writeFileSync(file, batch.map((q) => JSON.stringify(q)).join("\n") + "\n");
    index.push({ file, tag, n: batch.length });
  }
}
writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 1));
console.log(index.map((b) => `${b.file.split("/").pop()} ${b.n}`).join("\n"));
