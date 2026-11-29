// Skill audit, phase 2 (2026-11-29): builds the one proposal file of every proposed move across all real
// live questions. Inputs: every question (draw-sample --all), the pilot's merged verdicts, the phase-2
// reader verdicts, the blind second reads of each move, and the orchestrator's decisions on
// disagreements. A move is "apply" when it is high or medium confidence AND the second read agreed or the
// orchestrator confirmed it; otherwise "hold". Writes the proposal (JSON) and prints the summary.
// Proposes only: nothing here touches the database.
// Usage: node scripts/bank/skill-audit/build-proposal.mjs <all.jsonl> <pilot-verdicts.jsonl>
//          <phase2-verdicts-dir> <second-read-dir> <decisions.jsonl> <out.json>
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [allFile, pilotFile, p2Dir, secondDir, decisionsFile, outFile] = process.argv.slice(2);
if (!outFile) throw new Error("usage: see the header");
const here = dirname(fileURLToPath(import.meta.url));
const defs = JSON.parse(readFileSync(join(here, "definitions.json"), "utf8"));
const ids72 = defs.skills.map((s) => s.id);
const jl = (f) =>
  existsSync(f)
    ? readFileSync(f, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const dirRows = (d) =>
  readdirSync(d)
    .filter((f) => f.endsWith(".jsonl"))
    .sort()
    .flatMap((f) => jl(join(d, f)));

const qs = jl(allFile);
const pilot = new Map(jl(pilotFile).map((r) => [r.id, r]));
const p2 = new Map(dirRows(p2Dir).map((v) => [v.id, v]));
const second = new Map(dirRows(secondDir).map((v) => [v.id, v]));
const decisions = new Map(jl(decisionsFile).map((d) => [d.id, d]));

const verdict = []; // one per question
const problems = [];
for (const q of qs) {
  let v;
  if (p2.has(q.id)) {
    const r = p2.get(q.id);
    v = { proposed: r.skill, confidence: r.confidence, reason: r.reason, source: "phase 2 reader" };
  } else if (pilot.has(q.id)) {
    const r = pilot.get(q.id);
    v = {
      proposed: r.proposed_skill,
      confidence: r.confidence,
      reason: r.reason,
      source:
        r.reader_skill === r.proposed_skill ? "pilot reader" : "pilot reader, orchestrator ruling",
    };
  } else {
    problems.push(`no verdict for ${q.id}`);
    continue;
  }
  // "outside": the domain card had no fitting skill; the blind second read (whole-section card) names
  // the skill, and the move is held unless the orchestrator confirms it.
  if (v.proposed === "outside") {
    const s = second.get(q.id);
    v.outside = true;
    v.proposed = s?.skill ?? q.current_skill;
    v.reason = `First reader: no skill in its domain fits (${v.reason}); second read chose this.`;
  }
  if (!ids72.includes(v.proposed)) problems.push(`bad skill ${v.proposed} for ${q.id}`);
  verdict.push({ q, ...v });
}

const apply = [];
const hold = [];
for (const v of verdict) {
  const d = decisions.get(v.q.id);
  let proposed = v.proposed;
  let confidence = v.confidence;
  let reason = v.reason;
  if (d?.decision === "keep") continue; // the orchestrator ruled the current skill right
  if (d?.decision === "retarget") {
    proposed = d.skill;
    confidence = d.confidence ?? confidence;
    reason = d.reason;
  }
  if (proposed === v.q.current_skill) continue;
  const s = second.get(v.q.id);
  if (!s && !d) problems.push(`move without a second read: ${v.q.id}`);
  // An "outside" move takes its skill from the second read, so agreement means nothing there.
  const secondAgreed = s && !v.outside ? s.skill === proposed : null;
  const confirmed =
    d?.decision === "apply" || d?.decision === "retarget" || v.source.includes("orchestrator");
  const row = {
    id: v.q.id,
    pool: v.q.pool,
    subject: v.q.subject,
    current_skill: v.q.current_skill,
    proposed_skill: proposed,
    confidence,
    reason,
    second_read_skill: s?.skill ?? null,
    second_read_agreed: secondAgreed,
    orchestrator_confirmed: confirmed,
    ...(v.outside ? { first_reader_outside: true } : {}),
    ...(d?.note ? { orchestrator_note: d.note } : {}),
  };
  const ok =
    (confidence === "high" || confidence === "medium") &&
    (secondAgreed || confirmed) &&
    d?.decision !== "hold";
  (ok ? apply : hold).push(row);
}

// Counts per skill before and after (applying only the "apply" list), all and practice only.
const counts = Object.fromEntries(
  ids72.map((id) => [id, { before: 0, after: 0, practice_before: 0, practice_after: 0 }])
);
const moved = new Map(apply.map((m) => [m.id, m.proposed_skill]));
for (const q of qs) {
  const after = moved.get(q.id) ?? q.current_skill;
  counts[q.current_skill].before++;
  counts[after].after++;
  if (q.pool === "practice") {
    counts[q.current_skill].practice_before++;
    counts[after].practice_after++;
  }
}
const pairs = (list) =>
  Object.entries(
    list.reduce((m, r) => {
      const k = `${r.current_skill} -> ${r.proposed_skill}`;
      m[k] = (m[k] ?? 0) + 1;
      return m;
    }, {})
  )
    .sort((a, b) => b[1] - a[1])
    .map(([move, n]) => ({ move, n }));
const summary = {
  questions: qs.length,
  verdicts: verdict.length,
  moves_proposed: apply.length + hold.length,
  apply: apply.length,
  hold: hold.length,
  apply_rw: apply.filter((r) => r.subject === "reading").length,
  apply_math: apply.filter((r) => r.subject === "math").length,
  hold_low_confidence: hold.filter((r) => r.confidence === "low").length,
  hold_disagreement: hold.filter((r) => r.confidence !== "low").length,
  under_10_practice_after: Object.entries(counts)
    .filter(([, c]) => c.practice_after < 10)
    .map(([id, c]) => ({ id, ...c })),
  top_apply_moves: pairs(apply).slice(0, 25),
  problems: problems.length,
};
writeFileSync(
  outFile,
  JSON.stringify(
    {
      about: "Skill audit phase 2 proposal (2026-11-29). Proposals only.",
      summary,
      counts,
      apply,
      hold,
    },
    null,
    1
  ) + "\n"
);
console.log(JSON.stringify(summary, null, 1));
if (problems.length) console.error(problems.join("\n"));
