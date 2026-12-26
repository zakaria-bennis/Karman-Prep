// Generation v2 (2026-12-01): helper steps for the rebuilt process. Holds no question text; every file it
// reads or writes sits outside the repository (question text is under copyright or unreleased).
//   slots   <reals> <skeletons.jsonl> <level> <n> <out> [--pool pool.jsonl] [--prefix p]
//           sources only from original reals in pool practice (never test or tryout)
//           picks n real sources at a level, spreading over families and least-used sources
//   reals   <reals> <level> <out>                 every real at a level (writer and critic input)
//   strip   <drafts> <out>                         blind copy for the solver (no key, solution, notes)
//   level   <reals> <drafts> <anchors-out> <items-out> [--per 2]   inputs for the difficulty reader
//   overlap <reals> <drafts>                       longest shared word run with any real item
//   gate    <drafts> <solver-out> <leveler-out> <pass-out> [--pool pool.jsonl] [--source-levels f]
//           keeps drafts the blind solver gets right and the leveler puts within 1 of the target;
//           with --pool, appends passes to the pool (each with its full record)
//   mixin   <pool> <reals> <round-dir> [--k 5] [--levels 1,5]   takes k never-judged pool items into a
//           partd.mjs round (written.jsonl, parents.jsonl) and marks them judged
//   tally   <pool>                                 pool counts by level and status
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";

const rd = (f) =>
  existsSync(f)
    ? readFileSync(f, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const wr = (f, rows) => writeFileSync(f, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
const [cmd, ...a] = process.argv.slice(2);
const opt = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
const h = (s) => createHash("sha256").update(s).digest("hex");
const num = (s) => {
  const t = String(s).trim().replace(/^\$/, "");
  if (/^-?\d+\/\d+$/.test(t)) {
    const [p, q] = t.split("/");
    return +p / +q;
  }
  return Number(t);
};
const sameAnswer = (x, y) => {
  const xs = String(x)
    .split(/\s+or\s+|,\s*/)
    .map((s) => s.trim());
  const ys = String(y)
    .split(/\s+or\s+|,\s*/)
    .map((s) => s.trim());
  return xs.some((p) =>
    ys.some(
      (q) =>
        p.toUpperCase() === q.toUpperCase() ||
        (!isNaN(num(p)) && !isNaN(num(q)) && Math.abs(num(p) - num(q)) < 1e-3)
    )
  );
};

if (cmd === "slots") {
  const [realsF, skelF, level, n, out] = a;
  // practice-pool sources only (orchestrator, 2026-12-03): never draft from an exam (test) or tryout real
  const all = rd(realsF);
  if (all.some((r) => r.pool === undefined || r.origin === undefined))
    throw new Error("slots: reals need pool and origin (fetch them with fetch-skill.mjs)");
  const reals = all.filter(
    (r) => r.difficulty_level === +level && r.origin === "original" && r.pool === "practice"
  );
  const skel = new Map(rd(skelF).map((s) => [s.id, s]));
  const pool = rd(opt("--pool", ""));
  const uses = new Map();
  for (const p of pool) uses.set(p.source, (uses.get(p.source) || 0) + 1);
  const famUse = new Map();
  for (const p of pool) famUse.set(p.family, (famUse.get(p.family) || 0) + 1);
  const prefix = opt("--prefix", `L${level}`);
  const start = pool.filter((p) => String(p.slot).startsWith(prefix)).length;
  const cands = reals
    .filter((r) => skel.has(r.id))
    .map((r) => ({ id: r.id, fam: skel.get(r.id).family }));
  const slots = [];
  for (let i = 0; i < +n; i++) {
    cands.sort(
      (x, y) =>
        (uses.get(x.id) || 0) - (uses.get(y.id) || 0) ||
        (famUse.get(x.fam) || 0) - (famUse.get(y.fam) || 0) ||
        h(`${i}${x.id}`).localeCompare(h(`${i}${y.id}`))
    );
    const c = cands[0];
    uses.set(c.id, (uses.get(c.id) || 0) + 1);
    famUse.set(c.fam, (famUse.get(c.fam) || 0) + 1);
    slots.push({ slot: `${prefix}-${start + i + 1}`, source: c.id, level: +level, family: c.fam });
  }
  wr(out, slots);
  console.log(slots.map((s) => `${s.slot} ${s.family}`).join("\n"));
} else if (cmd === "reals") {
  const [realsF, level, out] = a;
  const keep = ({
    id,
    difficulty_level,
    answer_format,
    question_text,
    figure_table_data,
    choices,
    correct_answer,
  }) => ({
    id,
    difficulty_level,
    answer_format,
    question_text,
    figure_table_data,
    choices,
    correct_answer,
  });
  const rows = rd(realsF)
    .filter((r) => r.difficulty_level === +level)
    .map(keep);
  wr(out, rows);
  console.log(rows.length);
} else if (cmd === "strip") {
  const rows = rd(a[0]).map((q) => ({
    question_text: q.question_text,
    figure_table_data: q.figure_table_data,
    answer_format: q.answer_format,
    choices: q.choices,
  }));
  wr(a[1], rows);
  console.log(`stripped ${rows.length}`);
} else if (cmd === "level") {
  const [realsF, draftsF, anchorsOut, itemsOut] = a;
  const per = +opt("--per", 2);
  const reals = rd(realsF).filter((r) => !/(image only)/.test(r.image_url || "") && !r.image_url);
  const anchors = [];
  for (const L of [...new Set(reals.map((r) => r.difficulty_level))].sort())
    anchors.push(
      ...reals
        .filter((r) => r.difficulty_level === L)
        .sort((x, y) => h(`anchor${x.id}`).localeCompare(h(`anchor${y.id}`)))
        .slice(0, per)
        .map((r) => ({
          level: L,
          question_text: r.question_text,
          figure_table_data: r.figure_table_data,
          choices: r.choices,
          correct_answer: r.correct_answer,
        }))
    );
  wr(anchorsOut, anchors);
  wr(
    itemsOut,
    rd(draftsF).map((q) => ({
      question_text: q.question_text,
      figure_table_data: q.figure_table_data,
      choices: q.choices,
      correct_answer: q.correct_answer,
      solution: q.solution,
    }))
  );
  console.log(`anchors ${anchors.length}, items ${rd(draftsF).length}`);
} else if (cmd === "overlap") {
  const words = (q) =>
    [
      q.question_text,
      ...(q.choices || []).map((c) => c.text),
      ...((q.figure_table_data && q.figure_table_data.rows) || []).flat(),
    ]
      .join(" ")
      .toLowerCase()
      .match(/[a-z0-9]+/g) || [];
  const reals = rd(a[0]).map((r) => ({ id: r.id, w: words(r) }));
  const STOCK = /is selected at random|what is the probability|at random from/;
  for (const d of rd(a[1])) {
    const w = words(d);
    let best = { n: 0 };
    for (const r of reals) {
      const R = new Map();
      for (let i = 0; i + 4 <= r.w.length; i++) {
        const k = r.w.slice(i, i + 4).join(" ");
        if (!R.has(k)) R.set(k, []);
        R.get(k).push(i);
      }
      for (let i = 0; i + 4 <= w.length; i++)
        for (const j of R.get(w.slice(i, i + 4).join(" ")) || []) {
          let n = 0;
          while (w[i + n] && w[i + n] === r.w[j + n]) n++;
          if (n > best.n) best = { n, id: r.id, run: w.slice(i, i + n).join(" ") };
        }
    }
    const stockOnly = best.n <= 10 && STOCK.test(best.run || "");
    console.log(
      `${d.slot}\tlongest ${best.n}${best.n > 6 && !stockOnly ? "  FLAG" : ""}\t${best.id === d.source ? "source" : "other"}`
    );
  }
} else if (cmd === "gate") {
  const [draftsF, solF, levF, passOut] = a;
  const drafts = rd(draftsF);
  const sol = new Map(rd(solF).map((s) => [s.n, s]));
  const lev = new Map(rd(levF).map((s) => [s.n, s]));
  const pass = [];
  const srcLev = new Map(rd(opt("--source-levels", "")).map((x) => [x.source, x.level]));
  drafts.forEach((d, i) => {
    const s = sol.get(i + 1) || {};
    const l = lev.get(i + 1) || {};
    const solved = sameAnswer(s.answer, d.correct_answer) && !s.problem;
    // --source-levels <file> (orchestrator, 2026-12-02): JSONL {source, level}, the leveler's blind read of
    // the real source in the same run. A pure-math NUMBER VARIANT (no structural `change`) also passes
    // when it reads within 1 of its own source; it stays stored at the source's bank label.
    const srcRead = d.change ? null : (srcLev.get(d.source) ?? null);
    // a variant read 2 or more easier than its own source fails either way (orchestrator, 2026-12-02)
    const leveled =
      (Math.abs((l.level ?? 99) - d.difficulty_level) <= 1 ||
        (srcRead != null && Math.abs((l.level ?? 99) - srcRead) <= 1)) &&
      !(srcRead != null && (l.level ?? 99) <= srcRead - 2);
    console.log(
      `${d.slot}\tsolver ${solved ? "ok" : `NO (${s.answer} vs ${d.correct_answer}${s.problem ? "; " + s.problem : ""})`}\tlevel target ${d.difficulty_level} read ${l.level} (sure ${l.sure})${leveled ? "" : "  OFF"}`
    );
    if (solved && leveled)
      pass.push({
        ...d,
        gate: { solver: s, leveler: l, ...(srcRead != null ? { source_leveler: srcRead } : {}) },
        judged: null,
        status: "passed-gates",
      });
  });
  wr(passOut, pass);
  if (a.includes("--pool"))
    for (const p of pass) appendFileSync(opt("--pool", ""), JSON.stringify(p) + "\n");
  console.log(`passed ${pass.length} of ${drafts.length}`);
} else if (cmd === "mixin") {
  const [poolF, realsF, dir] = a;
  const k = +opt("--k", 5);
  const levels = opt("--levels", "") ? opt("--levels", "").split(",").map(Number) : null;
  const pool = rd(poolF);
  // --slots a,b,c: take exactly these (screening rounds); --screen: mark screened, not judged, and
  // never count the round toward the bar (screening judges are trained against, measurement is not)
  const want = opt("--slots", "") ? opt("--slots", "").split(",") : null;
  const screen = a.includes("--screen");
  const fresh = want
    ? want.map((s) => pool.find((p) => p.slot === s))
    : pool.filter(
        (p) => !p.judged && !p.screen_caught && (!levels || levels.includes(p.difficulty_level))
      );
  if (fresh.length < k) throw new Error(`only ${fresh.length} fresh items`);
  fresh.sort((x, y) => h(dir + x.slot).localeCompare(h(dir + y.slot)));
  // At most one item of ours per reasoning family in a round (three same-frame items of ours in one mix
  // read as a template, j7). Family comes from the source's skeleton.
  const skelF = join(dirname(realsF), "skeletons.jsonl");
  const famOf = new Map(rd(skelF).map((s) => [s.id, s.family]));
  const fam = (p) => p.cid || p.family || famOf.get(p.source) || p.source;
  const take = [];
  const fams = new Set();
  for (const p of fresh) if (take.length < k && !fams.has(fam(p))) (take.push(p), fams.add(fam(p)));
  if (take.length < k)
    throw new Error(
      `only ${take.length} fresh families; write more before judging (j10: twins in one mix)`
    );
  mkdirSync(dir, { recursive: true });
  wr(join(dir, "written.jsonl"), take);
  const reals = new Map(rd(realsF).map((r) => [r.id, r]));
  // Every real an item was derived from (its source, or a composed skeleton's closest reals) stays out
  // of the mix: partd.mjs drops reals similar to any line of parents.jsonl.
  const derived = (p) => [p.source, ...(p.derived_from || [])].filter(Boolean);
  wr(
    join(dir, "parents.jsonl"),
    take
      .flatMap(derived)
      .map((id) => reals.get(id))
      .filter(Boolean)
      .map((r) => ({
        id: r.id,
        question: r.question_text,
        choices: (r.choices || []).map((c) => c.text),
      }))
  );
  const round = dir.split("/").filter(Boolean).pop();
  for (const p of pool)
    if (take.includes(p)) {
      if (screen) p.screened = [...(p.screened || []), round];
      else p.judged = round;
    }
  wr(poolF, pool);
  console.log(`round ${round}: ${take.map((t) => `${t.slot}(L${t.difficulty_level})`).join(" ")}`);
} else if (cmd === "picked") {
  // picked <pool> <round-dir>: after partd.mjs score, maps the judge's picks of ours to slots; in a
  // screening round (--screen) marks them screen_caught in the pool.
  const [poolF, dir] = a;
  const key = JSON.parse(readFileSync(join(dir, "key.json"), "utf8"));
  const items = JSON.parse(readFileSync(join(dir, "items.json"), "utf8"));
  const judge = JSON.parse(readFileSync(join(dir, "judge.json"), "utf8"));
  const written = rd(join(dir, "written.jsonl"));
  const slotOf = (label) => {
    const it = items.find((i) => i.label === label);
    const w = written.find((x) => it.question.includes(String(x.question_text).slice(0, 40)));
    return w ? w.slot : null;
  };
  const caught = judge.picks
    .filter((p) => key.find((x) => x.label === p.label).src === "written")
    .map((p) => slotOf(p.label));
  const ranks = key
    .filter((x) => x.src === "written")
    .map((x) => `${slotOf(x.label)}@${judge.ranking.indexOf(x.label) + 1}`);
  if (a.includes("--screen")) {
    const pool = rd(poolF);
    for (const p of pool)
      if (caught.includes(p.slot)) p.screen_caught = dir.split("/").filter(Boolean).pop();
    wr(poolF, pool);
  }
  console.log(`caught ${caught.length}: ${caught.join(" ")} | ranks ${ranks.join(" ")}`);
} else if (cmd === "famcheck") {
  // famcheck <skill-dir> <round-dir>: after partd.mjs mix, says whether each item of ours shares a
  // family with a real in the same mix (results are reported separately for those mixes), and
  // confirms no real it was derived from is in the mix.
  const [skillDir, dir] = a;
  const famOf = new Map(rd(join(skillDir, "skeletons.jsonl")).map((s) => [s.id, s.family]));
  const key = JSON.parse(readFileSync(join(dir, "key.json"), "utf8"));
  const realIds = key.filter((x) => x.src === "real").map((x) => x.id);
  const realFams = new Set(realIds.map((id) => famOf.get(id)));
  const out = rd(join(dir, "written.jsonl")).map((p) => {
    const fams = [p.source, ...(p.derived_from || [])].map((id) => famOf.get(id)).filter(Boolean);
    const derivedIn = [p.source, ...(p.derived_from || [])].filter((id) => realIds.includes(id));
    return {
      slot: p.slot,
      sameFamilyReal: fams.some((f) => realFams.has(f)),
      derivedInMix: derivedIn,
    };
  });
  writeFileSync(join(dir, "famcheck.json"), JSON.stringify(out, null, 1));
  const n = out.filter((o) => o.sameFamilyReal).length;
  console.log(
    `${n} of ${out.length} of ours have a same-family real in the mix; derived reals in mix: ${out.flatMap((o) => o.derivedInMix).length}`
  );
} else if (cmd === "tally") {
  const pool = rd(a[0]);
  const t = {};
  for (const p of pool) {
    const k = `L${p.difficulty_level} ${p.status}${p.judged ? " judged" : ""}`;
    t[k] = (t[k] || 0) + 1;
  }
  console.log(pool.length, JSON.stringify(t));
} else throw new Error("unknown command");
