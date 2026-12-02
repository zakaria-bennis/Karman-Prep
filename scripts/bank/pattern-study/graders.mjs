// Three graders (founder, 2026-12-02): SIMILARITY, IDENTIFIABILITY, DIFFICULTY, with a stored verdict on
// every item we made. Holds no question text; every file it reads or writes sits outside the repository.
//   sim-prep   <skill-dir> <file>...      groups of 5 targets, each with its source (S), nearest other real
//                                          (R) and nearest other item of ours (O): <skill-dir>/grades/sim-g<k>-in.json
//   report     <skill-dir> <file>...      merges sim verdicts, judge rounds, student-eye and leveler into
//                                          <skill-dir>/grades/grades.jsonl and prints the per-skill row
//   lv-prep    <skill-dir> <n>            held-out reals for a blind leveler check (anchors 2 per level from the rest)
//   lv-score   <skill-dir>                how often the leveler lands within one level of the bank's label
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const [cmd, dir, ...rest] = process.argv.slice(2);
const rd = (f) =>
  existsSync(f)
    ? readFileSync(f, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const wr = (f, a) =>
  writeFileSync(f, a.map((x) => JSON.stringify(x)).join("\n") + (a.length ? "\n" : ""));
const h = (s) => createHash("md5").update(s).digest("hex");
const text = (q) =>
  [
    q.question_text,
    q.figure_table_data ? JSON.stringify(q.figure_table_data) : "",
    ...(q.choices || []).map((c) => c.text),
  ].join(" ");
const words = (q) =>
  new Set(
    text(q)
      .toLowerCase()
      .match(/[a-z]{4,}/g) || []
  );
const nums = (q) => text(q).match(/\d+(\.\d+)?/g) || [];
const jac = (A, B) => {
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / Math.max(1, A.size + B.size - n);
};
const numOverlap = (a, b) => {
  const B = [...b];
  let n = 0;
  for (const x of a) {
    const i = B.indexOf(x);
    if (i >= 0) (n++, B.splice(i, 1));
  }
  return n / Math.max(1, Math.min(a.length, b.length));
};
const sim = (a, b) => 0.5 * jac(words(a), words(b)) + 0.5 * numOverlap(nums(a), nums(b));
const realsOf = (d) => {
  const r = rd(join(d, "real-clean.jsonl"));
  return r.length ? r : rd(join(d, "reals-v2.jsonl"));
};
const show = (q, tag, id) => ({
  tag,
  id,
  level: q.difficulty_level,
  question: q.question_text,
  table: q.figure_table_data || null,
  choices: (q.choices || []).map((c) => `${c.letter}) ${c.text}`),
  answer: q.correct_answer,
});
const loadOurs = (files) => files.flatMap((f) => rd(join(dir, f)).map((q) => ({ ...q, _file: f })));

if (cmd === "sim-prep") {
  const ours = loadOurs(rest);
  const reals = realsOf(dir);
  mkdirSync(join(dir, "grades"), { recursive: true });
  const targets = ours.map((t) => {
    const src = reals.find((r) => r.id === t.source);
    const R = reals
      .filter((r) => r.id !== t.source)
      .map((r) => [sim(t, r), r])
      .sort((a, b) => b[0] - a[0])[0];
    const O = ours
      .filter((o) => o.slot !== t.slot)
      .map((o) => [sim(t, o), o])
      .sort((a, b) => b[0] - a[0])[0];
    return {
      target: show(t, "T", t.slot),
      comparators: [
        src && show(src, "S", src.id),
        R && show(R[1], "R", R[1].id),
        O && show(O[1], "O", O[1].slot),
      ].filter(Boolean),
    };
  });
  let k = 0;
  for (let i = 0; i < targets.length; i += 5) {
    k++;
    writeFileSync(
      join(dir, "grades", `sim-g${k}-in.json`),
      JSON.stringify(targets.slice(i, i + 5), null, 1)
    );
  }
  console.log(dir, "targets", targets.length, "groups", k);
} else if (cmd === "report") {
  const ours = loadOurs(rest);
  const reals = realsOf(dir);
  const g = join(dir, "grades");
  // SIMILARITY
  const simV = new Map();
  if (existsSync(g))
    for (const f of readdirSync(g).filter((f) => /^sim-g\d+-out\.jsonl$/.test(f)))
      for (const v of rd(join(g, f))) simV.set(v.slot, v);
  // IDENTIFIABILITY: every round dir with written.jsonl + judge.json, and every student-eye dir
  const judged = new Map();
  const roundDirs = [];
  const walk = (d, depth) => {
    if (depth > 3) return;
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (!statSync(p).isDirectory()) continue;
      if (existsSync(join(p, "written.jsonl")) && existsSync(join(p, "judge.json")))
        roundDirs.push(p);
      else walk(p, depth + 1);
    }
  };
  walk(dir, 0);
  for (const rdir of roundDirs) {
    const key = JSON.parse(readFileSync(join(rdir, "key.json"), "utf8"));
    const items = JSON.parse(readFileSync(join(rdir, "items.json"), "utf8"));
    const judge = JSON.parse(readFileSync(join(rdir, "judge.json"), "utf8"));
    const written = rd(join(rdir, "written.jsonl"));
    const N = key.length;
    for (const x of key.filter((x) => x.src === "written")) {
      const it = items.find((i) => i.label === x.label);
      const w = written.find(
        (q) => it && it.question.includes(String(q.question_text).slice(0, 40))
      );
      if (!w) continue;
      const rec = judged.get(w.slot) || [];
      rec.push({
        round: rdir.slice(dir.length + 1),
        caught: judge.picks.some((p) => p.label === x.label),
        rank: judge.ranking.indexOf(x.label) + 1,
        n: N,
      });
      judged.set(w.slot, rec);
    }
  }
  const eyes = new Map();
  for (const sd of readdirSync(dir).filter((f) => /^student/.test(f))) {
    const kf = join(dir, sd, "key.json");
    if (!existsSync(kf)) continue;
    const key = JSON.parse(readFileSync(kf, "utf8"));
    for (const s of Object.keys(key))
      for (const x of rd(join(dir, sd, `${s}-out.jsonl`))) {
        const e = key[s].find((k) => k.n === x.n);
        if (!e || e.src !== "ours") continue;
        const rec = eyes.get(e.id) || [];
        rec.push({ set: sd, off: !!x.off, why: x.why || "" });
        eyes.set(e.id, rec);
      }
  }
  // DIFFICULTY from the stored gate record (the leveler's blind read)
  const perStem = {};
  const out = [];
  for (const q of ours) {
    const sv = simV.get(q.slot);
    const similarity = !sv
      ? { verdict: "ungraded" }
      : {
          verdict: sv.verdict,
          closest: sv.closest,
          closest_id: sv.closest_id,
          same: sv.same || [],
          why: sv.why,
        };
    // --no-judge: the recognition check found the skill's reals memorable, so judge rounds measured
    // memory, not writing; only student-eye counts for this skill.
    const j = rest.includes("--no-judge") ? [] : judged.get(q.slot) || [];
    const e = eyes.get(q.slot) || [];
    const flagged = e.filter((x) => x.off);
    const caughtN = j.filter((x) => x.caught).length;
    const identifiability = {
      verdict:
        flagged.length || caughtN >= 2 ? "stopped" : j.length || e.length ? "pass" : "unmeasured",
      judge: j,
      student_eye: e,
      reason: flagged.length
        ? `student-eye: ${flagged[0].why}`
        : caughtN >= 2
          ? `caught in ${caughtN} judge rounds`
          : "",
    };
    const lv = q.gate && q.gate.leveler ? q.gate.leveler.level : (q.level_read ?? null);
    // graded at its current label; an item relabeled to the level the leveler read keeps a note of the
    // original target
    const target = q.difficulty_level;
    const difficulty = {
      verdict: lv == null ? "ungraded" : Math.abs(lv - target) <= 1 ? "pass" : "stopped",
      intended: target,
      leveler: lv,
      relabeled_from: q.level_note ? Number((q.level_note.match(/target (\d)/) || [])[1]) : null,
    };
    const stopped = [];
    if (similarity.verdict === "near-copy") stopped.push("similarity");
    if (identifiability.verdict === "stopped") stopped.push("identifiability");
    if (difficulty.verdict === "stopped") stopped.push("difficulty");
    // cap: two of ours per real stem, counted among items not already stopped, in pool order
    if (!stopped.length && q.source) {
      perStem[q.source] = (perStem[q.source] || 0) + 1;
      if (perStem[q.source] > 2) stopped.push("similarity (cap 2 per real stem)");
    }
    out.push({
      slot: q.slot,
      file: q._file,
      level: q.difficulty_level,
      source: q.source || null,
      similarity,
      identifiability,
      difficulty,
      // kept only when all three PASS (founder: "If it's able to pass all three"); an unmeasured or
      // ungraded item waits (pending), it is not kept
      kept:
        stopped.length === 0 &&
        identifiability.verdict === "pass" &&
        similarity.verdict !== "ungraded" &&
        difficulty.verdict === "pass",
      pending:
        stopped.length === 0 &&
        !(
          identifiability.verdict === "pass" &&
          similarity.verdict !== "ungraded" &&
          difficulty.verdict === "pass"
        ),
      stopped_by: stopped,
      // Second tier (orchestrator, 2026-12-02): a near-copy of its own source whose answer set is
      // different, passing identifiability and difficulty, is stored as "number variant of <source>".
      // Never counted as kept; usable only if the founder allows it, and then never served in a set
      // with its source or another variant of it.
      variant_tier:
        similarity.verdict === "near-copy" &&
        similarity.closest === "S" &&
        !(sv?.same || []).includes("answers") &&
        identifiability.verdict === "pass" &&
        difficulty.verdict === "pass"
          ? `number variant of ${q.source}`
          : null,
    });
  }
  mkdirSync(g, { recursive: true });
  wr(join(g, "grades.jsonl"), out);
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
  const byFile = {};
  for (const o of out) {
    const b = (byFile[o.file] ||= {
      n: 0,
      kept: 0,
      sim: 0,
      ident: 0,
      diff: 0,
      ungraded: 0,
      unmeasured: 0,
      variant: 0,
    });
    b.n++;
    if (o.kept) b.kept++;
    if (o.variant_tier) b.variant_tier = (b.variant_tier || 0) + 1;
    if (o.pending) b.pending = (b.pending || 0) + 1;
    if (o.stopped_by.some((s) => s.startsWith("similarity"))) b.sim++;
    if (o.stopped_by.includes("identifiability")) b.ident++;
    if (o.stopped_by.includes("difficulty")) b.diff++;
    if (o.similarity.verdict === "ungraded") b.ungraded++;
    if (o.similarity.verdict === "variant") b.variant++;
    if (o.identifiability.verdict === "unmeasured") b.unmeasured++;
  }
  const lvl = (a) => {
    const m = {};
    for (const x of a) m[x] = (m[x] || 0) + 1;
    return Object.keys(m)
      .sort()
      .map((k) => `L${k}:${m[k]}`)
      .join(" ");
  };
  const keptLv = out.filter((o) => o.kept).map((o) => o.level);
  const realLv = reals.map((r) => r.difficulty_level);
  console.log(
    JSON.stringify({
      skill: dir.split("/").filter(Boolean).pop(),
      files: byFile,
      mean_level_kept: +mean(keptLv).toFixed(2),
      mean_level_reals: +mean(realLv).toFixed(2),
      spread_kept: lvl(keptLv),
      spread_reals: lvl(realLv),
      easier_flag:
        mean(keptLv) < mean(realLv) - 0.5 || Math.max(...keptLv) < Math.max(...realLv) - 1,
    })
  );
} else if (cmd === "lv-prep") {
  const n = Number(rest[0] || 15);
  const reals = realsOf(dir).filter((r) => !r.image_url);
  const sorted = reals.slice().sort((a, b) => h("lv" + a.id).localeCompare(h("lv" + b.id)));
  const held = [];
  const levels = [...new Set(reals.map((r) => r.difficulty_level))].sort();
  // hold out evenly across levels, keep at least 2 per level for anchors
  for (let i = 0; held.length < n && i < 50; i++)
    for (const L of levels) {
      const pool = sorted.filter((r) => r.difficulty_level === L && !held.includes(r));
      if (pool.length > 2 && held.length < n) held.push(pool[0]);
    }
  const anchors = levels.flatMap((L) =>
    sorted.filter((r) => r.difficulty_level === L && !held.includes(r)).slice(0, 2)
  );
  mkdirSync(join(dir, "grades"), { recursive: true });
  wr(
    join(dir, "grades", "lv-anchors.jsonl"),
    anchors.map((r) => ({
      level: r.difficulty_level,
      question: r.question_text,
      table: r.figure_table_data || null,
      choices: (r.choices || []).map((c) => `${c.letter}) ${c.text}`),
      answer: r.correct_answer,
    }))
  );
  wr(
    join(dir, "grades", "lv-items.jsonl"),
    held.map((r) => ({
      question: r.question_text,
      table: r.figure_table_data || null,
      choices: (r.choices || []).map((c) => `${c.letter}) ${c.text}`),
    }))
  );
  writeFileSync(
    join(dir, "grades", "lv-key.json"),
    JSON.stringify(held.map((r, i) => ({ n: i + 1, id: r.id, level: r.difficulty_level })))
  );
  console.log(dir, "anchors", anchors.length, "held-out", held.length);
} else if (cmd === "lv-score") {
  const key = JSON.parse(readFileSync(join(dir, "grades", "lv-key.json"), "utf8"));
  const out = rd(join(dir, "grades", "lv-out.jsonl"));
  let w1 = 0,
    ex = 0,
    lower = 0;
  for (const o of out) {
    const k = key.find((x) => x.n === o.n);
    if (Math.abs(o.level - k.level) <= 1) w1++;
    if (o.level === k.level) ex++;
    if (o.level < k.level) lower++;
  }
  console.log(
    dir,
    `leveler on ${out.length} held-out reals: within one ${w1}, exact ${ex}, read lower ${lower}`
  );
} else throw new Error("commands: sim-prep, report, lv-prep, lv-score");
