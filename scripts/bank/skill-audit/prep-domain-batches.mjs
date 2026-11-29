// Skill audit, phase 2 (2026-11-29): blind reader batches of at most 20, grouped by the questions'
// CURRENT domain, each with a compact card holding only the skills of that domain and its nearest
// neighbor domains (orchestrator's ruling, to keep each reader small). The current skill is not shown;
// the domain is implied by the card. Also writes one section-wide card per section for questions a
// reader marks "outside".
// Usage: node scripts/bank/skill-audit/prep-domain-batches.mjs <questions.jsonl> <out-dir> [--skip-ids file] [--size 20]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const [input, outDir] = args;
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const SIZE = Number(opt("--size", "20"));
const skipFile = opt("--skip-ids", null);
const skip = new Set(
  skipFile && existsSync(skipFile) ? readFileSync(skipFile, "utf8").split("\n").filter(Boolean) : []
);
const here = dirname(fileURLToPath(import.meta.url));
const defs = JSON.parse(readFileSync(join(here, "definitions.json"), "utf8"));
const skillOf = new Map(defs.skills.map((s) => [s.id, s]));

const DOMAINS = {
  ii: { name: "Information and Ideas", with: ["Information and Ideas", "Craft and Structure"] },
  cs: { name: "Craft and Structure", with: ["Craft and Structure", "Information and Ideas"] },
  ei: { name: "Expression of Ideas", with: ["Expression of Ideas", "Information and Ideas"] },
  sec: { name: "Standard English Conventions", with: ["Standard English Conventions"] },
  alg: { name: "Algebra", with: ["Algebra", "Advanced Math", "Problem-Solving and Data Analysis"] },
  adv: { name: "Advanced Math", with: ["Advanced Math", "Algebra"] },
  psda: {
    name: "Problem-Solving and Data Analysis",
    with: ["Problem-Solving and Data Analysis", "Algebra"],
  },
  geo: { name: "Geometry and Trigonometry", with: ["Geometry and Trigonometry", "Algebra"] },
};
const RULES = [
  "Judge by the task and what the choices differ in, never by the topic.",
  "When a question uses several skills, the skill the DECIDING step depends on wins (the step a student who misses it most likely could not do). Routine arithmetic, routine algebra or reading a value off a figure never decides when a harder idea is also needed.",
  "Confidence: high = textbook case; medium = a close neighbor is defensible; low = nothing fits well.",
];
const card = (domainNames, note) => ({
  rules: RULES,
  ...(note ? { note } : {}),
  skills: defs.skills
    .filter((s) => domainNames.includes(s.domain))
    .map((s) => ({
      id: s.id,
      name: s.name,
      domain: s.domain,
      asks: s.asks,
      not: s.notThis.join(" "),
      ...(s.tieBreak ? { tie: s.tieBreak } : {}),
    })),
});
mkdirSync(outDir, { recursive: true });
for (const [k, d] of Object.entries(DOMAINS))
  writeFileSync(
    join(outDir, `card-${k}.json`),
    JSON.stringify(
      card(
        d.with,
        'If a question fits NO skill on this card, answer skill "outside" and put your best guess of any SAT skill in the reason.'
      )
    )
  );
writeFileSync(
  join(outDir, "card-rw-all.json"),
  JSON.stringify(
    card([
      "Information and Ideas",
      "Craft and Structure",
      "Expression of Ideas",
      "Standard English Conventions",
    ])
  )
);
writeFileSync(
  join(outDir, "card-math-all.json"),
  JSON.stringify(
    card([
      "Algebra",
      "Advanced Math",
      "Problem-Solving and Data Analysis",
      "Geometry and Trigonometry",
    ])
  )
);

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
const keyOf = Object.fromEntries(Object.entries(DOMAINS).map(([k, d]) => [d.name, k]));
const rank = (id) => createHash("sha256").update(`karman-audit-p2d:${id}`).digest("hex");
const qs = readFileSync(input, "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l))
  .filter((q) => !skip.has(q.id));
const index = [];
for (const [k] of Object.entries(DOMAINS)) {
  const list = qs
    .filter((q) => keyOf[skillOf.get(q.current_skill).domain] === k)
    .sort((a, b) => rank(a.id).localeCompare(rank(b.id)));
  for (let i = 0; i * SIZE < list.length; i++) {
    const name = `${k}-${String(i + 1).padStart(3, "0")}`;
    const batch = list.slice(i * SIZE, (i + 1) * SIZE).map((q) => {
      const { current_skill, tag_decided_by, subject, pool, ...blind } = q;
      return lean(blind);
    });
    writeFileSync(
      join(outDir, `${name}.jsonl`),
      batch.map((q) => JSON.stringify(q)).join("\n") + "\n"
    );
    index.push({ name, card: `card-${k}.json`, n: batch.length });
  }
}
writeFileSync(join(outDir, "index.json"), JSON.stringify(index));
const by = {};
for (const b of index) by[b.name.split("-")[0]] = (by[b.name.split("-")[0]] || 0) + 1;
console.log("questions", qs.length, "batches", index.length, by);
