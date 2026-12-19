// Three graders (founder, 2026-12-02): SIMILARITY, IDENTIFIABILITY, DIFFICULTY, with a stored verdict on
// every item we made. Holds no question text; every file it reads or writes sits outside the repository.
//   sim-prep   <skill-dir> <file>...      groups of 5 targets, each with its source (S), nearest other real
//                                          (R) and nearest other item of ours (O): <skill-dir>/grades/sim-g<k>-in.json
//   report     <skill-dir> <file>...      merges sim verdicts, judge rounds, student-eye and leveler into
//                                          <skill-dir>/grades/grades.jsonl and prints the per-skill row
//   ch-prep    <skill-dir> <file>...      CHOICES grader input (pure math): groups of 5 targets, each with
//                                          its real source: <skill-dir>/grades/ch-<tag>-g<k>-in.json
//   lv-prep    <skill-dir> <n>            held-out reals for a blind leveler check (anchors 2 per level from the rest)
//   lv-score   <skill-dir>                how often the leveler lands within one level of the bank's label
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const [cmd, dir, ...rest] = process.argv.slice(2);
// --tag t: prep files are named sim-<t>-g<k> / ch-<t>-g<k>, so a new batch never overwrites an old one
const tag = rest.includes("--tag") ? rest[rest.indexOf("--tag") + 1] : null;
const files = rest.filter(
  (x, i) => !x.startsWith("--") && rest[i - 1] !== "--tag" && rest[i - 1] !== "--only"
);
// --pure-math (founder, 2026-12-02: "Math is just math"): a number variant of a real stem passes
// similarity when its answer set is rebuilt and the CHOICES grader passes it; at most CAP number
// variants per real stem per level. Skills with a setting or prose keep the strict rule.
const pureMath = rest.includes("--pure-math");
const CAP = 3;
const outName = (kind, k) => `${kind}-${tag ? tag + "-" : ""}g${k}-in.json`;
// every <kind>-...-out.jsonl in grades/, oldest first, so a later grading of a slot wins
const readOuts = (g, kind) => {
  const m = new Map();
  if (!existsSync(g)) return m;
  const fs = readdirSync(g)
    .filter((f) => new RegExp(`^${kind}-.*-out\\.jsonl$`).test(f))
    .sort((a, b) => statSync(join(g, a)).mtimeMs - statSync(join(g, b)).mtimeMs);
  for (const f of fs) for (const v of rd(join(g, f))) m.set(v.slot, v);
  return m;
};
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
const loadOurs = (fl) => fl.flatMap((f) => rd(join(dir, f)).map((q) => ({ ...q, _file: f })));

if (cmd === "sim-prep") {
  const ours = loadOurs(files);
  const reals = realsOf(dir);
  mkdirSync(join(dir, "grades"), { recursive: true });
  // --only a,b: grade only these slots (comparators O still come from every file given)
  const only = rest.includes("--only") ? rest[rest.indexOf("--only") + 1].split(",") : null;
  const targets = ours
    .filter((t) => !only || only.includes(t.slot))
    .map((t) => {
      const src = reals.find((r) => r.id === t.source);
      // a structure-changed item (frame_from set) is compared with its frame donor B as R, so the
      // grader fails anything close to B as well as to A (RUNBOOK 2026-12-04)
      const donor = t.frame_from ? reals.find((r) => r.id === t.frame_from) : null;
      if (t.frame_from && !donor)
        throw new Error(`${t.slot}: frame_from ${t.frame_from} not found`);
      const R = donor
        ? [1, donor]
        : reals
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
      join(dir, "grades", outName("sim", k)),
      JSON.stringify(targets.slice(i, i + 5), null, 1)
    );
  }
  console.log(dir, "targets", targets.length, "groups", k);
} else if (cmd === "ch-prep") {
  const ours = loadOurs(files);
  const reals = realsOf(dir);
  mkdirSync(join(dir, "grades"), { recursive: true });
  const t = ours.map((q) => {
    const src = reals.find((r) => r.id === q.source);
    return { target: show(q, "T", q.slot), source: src ? show(src, "S", src.id) : null };
  });
  let k = 0;
  for (let i = 0; i < t.length; i += 5) {
    k++;
    writeFileSync(
      join(dir, "grades", outName("ch", k)),
      JSON.stringify(t.slice(i, i + 5), null, 1)
    );
  }
  console.log(dir, "targets", t.length, "groups", k);
} else if (cmd === "report") {
  const ours = loadOurs(files);
  const reals = realsOf(dir);
  const g = join(dir, "grades");
  // SIMILARITY
  const simV = readOuts(g, "sim");
  const chV = readOuts(g, "ch");
  // figure items (orchestrator, 2026-12-02): the FIGURE grader's verdict (fig-*-out) and the render
  // check (render-*-out: {slot, verdict, png_sha}, the engine's PNG of the final figure_spec)
  const figV = readOuts(g, "fig");
  const renV = readOuts(g, "render");
  // structure-changed items (frame_from set): the code check's outs, grades/frame-*-out.jsonl
  // (scripts/generator/frame-check-cli.ts lines { slot, pass, why })
  const frmV = readOuts(g, "frame");
  // sources are looked up among every fetched real of the skill (reals-v2 holds the figure reals
  // that real-clean leaves out)
  const srcPool = [...reals, ...rd(join(dir, "reals-v2.jsonl"))];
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
    // a structure-changed item needs BOTH judge rounds and student-eye (proposal of 2026-12-03)
    const structure = !!q.frame_from;
    const measured = structure ? j.length && e.length : j.length || e.length;
    const identifiability = {
      verdict: flagged.length || caughtN >= 2 ? "stopped" : measured ? "pass" : "unmeasured",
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
    const srcLv =
      pureMath && !q.change && q.gate && q.gate.source_leveler != null
        ? q.gate.source_leveler
        : null;
    const difficulty = {
      verdict:
        lv == null
          ? "ungraded"
          : (Math.abs(lv - target) <= 1 || (srcLv != null && Math.abs(lv - srcLv) <= 1)) &&
              !(srcLv != null && lv <= srcLv - 2)
            ? "pass"
            : "stopped",
      intended: target,
      leveler: lv,
      // pure-math number variants only: the leveler's blind read of the real source in the same run
      source_leveler: srcLv,
      relabeled_from: q.level_note ? Number((q.level_note.match(/target (\d)/) || [])[1]) : null,
    };
    // CHOICES (pure math only): every wrong choice a named plausible mistake, one a trap for the
    // commonest mistake, none absurd, not easier than the source's set
    const cv = chV.get(q.slot);
    const choices = !pureMath
      ? null
      : !cv
        ? { verdict: "ungraded" }
        : {
            verdict: cv.verdict,
            trap: cv.trap,
            easier_than_source: !!cv.easier_than_source,
            why: cv.why,
          };
    const numberVariant = pureMath && similarity.verdict === "number-variant";
    const stopped = [];
    if (similarity.verdict === "near-copy") stopped.push("similarity");
    // a structure-changed item must read as new or a variant (a near-copy of A or of B fails above)
    if (structure && similarity.verdict === "number-variant")
      stopped.push("similarity (structure-changed but read as a number variant)");
    const fc = structure ? frmV.get(q.slot) : null;
    const frame = structure
      ? fc
        ? { verdict: fc.pass ? "pass" : "stopped", why: fc.why }
        : { verdict: "ungraded" }
      : null;
    if (frame && frame.verdict === "stopped") stopped.push("frame check");
    if (structure) {
      const b = srcPool.find((r) => r.id === q.frame_from);
      if (!b) stopped.push("frame_from not found among the skill's reals");
      else if (b.origin !== "original" || b.pool !== "practice")
        stopped.push(`frame_from in pool ${b.pool} (practice only)`);
    }
    if (similarity.verdict === "number-variant" && !pureMath)
      stopped.push("similarity (number variant: strict rule for this skill)");
    if (choices && choices.verdict === "stopped") stopped.push("choices");
    const hasFig = q.figure_spec != null;
    const fv = figV.get(q.slot);
    const rv = renV.get(q.slot);
    const figure = hasFig
      ? fv
        ? { verdict: fv.verdict, why: fv.why }
        : { verdict: "ungraded" }
      : null;
    const render = hasFig
      ? rv
        ? { verdict: rv.verdict, png_sha: rv.png_sha }
        : { verdict: "ungraded" }
      : null;
    if (figure && figure.verdict === "stopped") stopped.push("figure");
    if (render && render.verdict === "stopped") stopped.push("render");
    // practice-pool sources only (orchestrator, 2026-12-03): a variant of an exam (test) or tryout
    // real would show a student that exam question's wording in practice
    if (q.source) {
      const src = srcPool.find((r) => r.id === q.source);
      if (!src) stopped.push("source not found among the skill's reals");
      else if (src.pool === undefined) throw new Error("report: reals need pool (fetch-skill.mjs)");
      else if (src.origin !== "original" || src.pool !== "practice")
        stopped.push(`source in pool ${src.pool} (practice only)`);
    }
    if (identifiability.verdict === "stopped") stopped.push("identifiability");
    if (difficulty.verdict === "stopped") stopped.push("difficulty");
    // cap: strict skills two of ours per real stem; pure math CAP number variants per stem per level
    // (structure-changed items are not capped), counted among items not already stopped, in pool order
    if (!stopped.length && q.source && (!pureMath || numberVariant)) {
      const key = pureMath ? `${q.source}|${q.difficulty_level}` : q.source;
      perStem[key] = (perStem[key] || 0) + 1;
      const cap = pureMath ? CAP : 2;
      if (perStem[key] > cap) stopped.push(`similarity (cap ${cap} per real stem)`);
    }
    const allPass =
      identifiability.verdict === "pass" &&
      similarity.verdict !== "ungraded" &&
      difficulty.verdict === "pass" &&
      (!choices || choices.verdict === "pass") &&
      (!figure || figure.verdict === "pass") &&
      (!frame || frame.verdict === "pass") &&
      (!render || (render.verdict === "pass" && !!render.png_sha));
    out.push({
      slot: q.slot,
      file: q._file,
      level: q.difficulty_level,
      source: q.source || null,
      similarity,
      identifiability,
      difficulty,
      choices,
      figure,
      render,
      ...(structure ? { frame_from: q.frame_from, change: q.change ?? null, frame } : {}),
      // the player keeps a variant out of any set holding its source or a sibling variant; setting
      // skills' "variant" rows carry it too (orchestrator, 2026-12-02); only "new" rows go without
      variant_family:
        q.source && (structure || numberVariant || similarity.verdict === "variant")
          ? `vf:${q.source}`
          : null,
      // kept only when all three PASS (founder: "If it's able to pass all three"); an unmeasured or
      // ungraded item waits (pending), it is not kept
      kept: stopped.length === 0 && allPass,
      pending: stopped.length === 0 && !allPass,
      stopped_by: stopped,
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
      number_variant: 0,
      choices: 0,
    });
    b.n++;
    if (o.kept) b.kept++;
    if (o.kept && o.similarity.verdict === "number-variant") b.number_variant++;
    if (o.stopped_by.includes("choices")) b.choices++;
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
} else throw new Error("commands: sim-prep, ch-prep, report, lv-prep, lv-score");
