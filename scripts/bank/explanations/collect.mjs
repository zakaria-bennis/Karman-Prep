// Explanations pass (2026-11-29). Settles every record of a skill from the files, read only:
//   passed_first     checker pass + automatic checks clean, first attempt
//   passed_rewrite   failed once, the rewrite passed a fresh checker + automatic checks
//   gold             written on the method card (checked by the orchestrator and the automatic checks)
//   founder          for the founder: a key or question the writer flagged and the checker agreed
//                    with, a key the checker doubted, a disputed flag, or a second failure
// Writes final/<skill>.jsonl (passed and gold: what apply.ts may write) and founder/<skill>.jsonl,
// and prints the counts.
//   node scripts/bank/explanations/collect.mjs <skill> [...]
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const HERE = "scripts/bank/explanations";
// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const jsonl = (f) =>
  existsSync(f)
    ? readFileSync(f, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const sha = (t) => (t == null ? null : createHash("sha256").update(t, "utf8").digest("hex"));
const autoOf = (skill, file) =>
  existsSync(file)
    ? new Map(
        execFileSync("npx", ["tsx", join(HERE, "check-auto.ts"), skill, file], { encoding: "utf8" })
          .split("\n")
          .filter(Boolean)
          .map((l) => JSON.parse(l))
          .map((r) => [r.id, r])
      )
    : new Map();

const total = {};
// orchestrator decisions, one line each with the reason (overrides.jsonl): only for a failure caused by
// this pass's own process, never for content the checker found wrong
const overrides = new Map(jsonl(join(DATA, "overrides.jsonl")).map((o) => [o.id, o]));
for (const skill of process.argv.slice(2)) {
  const snap = new Map(
    JSON.parse(readFileSync(join(DATA, ".snapshot", `${skill}.json`), "utf8")).map((q) => [q.id, q])
  );
  const index = JSON.parse(readFileSync(join(DATA, ".work", skill, "index.json"), "utf8"));
  const final = [];
  const founder = [];
  const count = {
    snapshot: snap.size,
    gold: 0,
    passed_first: 0,
    passed_rewrite: 0,
    founder: 0,
    pending: 0,
    moved_out: 0,
  };
  const keep = (p, status) => {
    const q = snap.get(p.id);
    final.push({
      id: p.id,
      skill,
      status,
      explanation: p.explanation,
      hint: p.hint,
      figure: p.figure ?? null,
      flags: p.flags ?? [],
      old_explanation_sha256: sha(q?.explanation_text),
      old_hint_sha256: sha(q?.hint),
    });
    count[status]++;
  };
  const autoGold = autoOf(skill, join(DATA, "gold", `${skill}.jsonl`));
  for (const g of jsonl(join(DATA, "gold", `${skill}.jsonl`))) {
    if (!snap.has(g.id)) count.moved_out++;
    else if (autoGold.get(g.id)?.ok) keep(g, "gold");
    else count.pending++;
  }
  for (const { batch, ids } of index) {
    const pfile = join(DATA, "proposals", skill, `${batch}.jsonl`);
    const rfile = join(DATA, "proposals", skill, `${batch}r.jsonl`);
    const p1 = new Map(jsonl(pfile).map((p) => [p.id, p]));
    const c1 = new Map(jsonl(join(DATA, "checks", skill, `${batch}.jsonl`)).map((c) => [c.id, c]));
    const p2 = new Map(jsonl(rfile).map((p) => [p.id, p]));
    const c2 = new Map(jsonl(join(DATA, "checks", skill, `${batch}r.jsonl`)).map((c) => [c.id, c]));
    const a1 = autoOf(skill, pfile);
    const a2 = autoOf(skill, rfile);
    for (const id of ids) {
      // moved to another skill since the batch was made (skill audit, 2026-11-30): its proposal
      // followed this card, so it is not kept; the new skill's batches cover it
      if (!snap.has(id)) {
        count.moved_out++;
        continue;
      }
      const p = p1.get(id);
      const c = c1.get(id);
      if (!p || !c) {
        count.pending++;
        continue;
      }
      const flagged = (p.flags ?? []).filter((f) =>
        ["wrong_key", "broken", "image"].includes(f.type)
      );
      if (flagged.length && c.verdict === "agree_flag") {
        founder.push({
          id,
          skill,
          why: "writer flag, checker agreed",
          flags: flagged,
          checker: c.problems ?? [],
        });
        count.founder++;
        continue;
      }
      if (c.verdict === "key_doubt") {
        founder.push({
          id,
          skill,
          why: "checker doubts the stored key",
          key: c.key,
          blind: c.blind,
          checker: c.problems ?? [],
        });
        count.founder++;
        continue;
      }
      // an orchestrator override for a first-check failure that was the checker's own misreading
      // (passage present but missed, a figure blank counted as prose): one line each, with the reason
      if (
        (c.verdict === "pass" || overrides.get(id)?.status === "passed_first") &&
        a1.get(id)?.ok
      ) {
        keep(p, "passed_first");
        continue;
      }
      const r = p2.get(id);
      const rc = c2.get(id);
      if (!r || !rc) {
        count.pending++;
        continue;
      }
      const rflag = (r.flags ?? []).filter((f) =>
        ["wrong_key", "broken", "image"].includes(f.type)
      );
      if (
        (rc.verdict === "pass" || overrides.get(id)?.status === "passed_rewrite") &&
        a2.get(id)?.ok
      )
        keep(r, "passed_rewrite");
      else {
        founder.push({
          id,
          skill,
          why:
            rflag.length && rc.verdict === "agree_flag"
              ? "writer flag on rewrite, checker agreed"
              : rc.verdict === "key_doubt"
                ? "checker doubts the stored key (rewrite)"
                : "failed twice",
          flags: rflag,
          key: rc.key,
          blind: rc.blind,
          checker: [...(c.problems ?? []), ...(rc.problems ?? [])],
          auto: a2.get(id)?.problems ?? [],
        });
        count.founder++;
      }
    }
  }
  mkdirSync(join(DATA, "final"), { recursive: true });
  mkdirSync(join(DATA, "founder"), { recursive: true });
  writeFileSync(
    join(DATA, "final", `${skill}.jsonl`),
    final.map((r) => JSON.stringify(r)).join("\n") + (final.length ? "\n" : "")
  );
  writeFileSync(
    join(DATA, "founder", `${skill}.jsonl`),
    founder.map((r) => JSON.stringify(r)).join("\n") + (founder.length ? "\n" : "")
  );
  console.log(JSON.stringify({ skill, ...count }));
  for (const [k, v] of Object.entries(count)) total[k] = (total[k] ?? 0) + v;
}
console.log(JSON.stringify({ total }));
