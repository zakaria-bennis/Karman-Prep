// Pattern study (2026-11-29), Part C: the automatic checker. Scores new (generated) questions against the
// measured patterns of real questions of the same skill and level, item by item, pass or fail. It checks
// only what can be measured; the reviewer checklist (library/REVIEWER-CHECKLIST.md) covers the rest.
// No database access. Input: a JSON array or JSONL of questions shaped like the bank rows (skill72 or
// skill_id, difficulty_level, subject, passage fields, question_text, choices [{letter,text}],
// correct_answer, answer_format, figure fields).
// Usage: node scripts/bank/pattern-study/check-question.mjs <questions.json|jsonl> [--stats results/real-stats.json] [--json]
import { readFileSync } from "node:fs";
import { features } from "./features.mjs";
import { dataPath } from "./data-dir.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file)
  throw new Error(
    "usage: check-question.mjs <questions.json|jsonl> [--stats <real-stats.json>] [--json]"
  );
const statsPath = args.includes("--stats")
  ? args[args.indexOf("--stats") + 1]
  : dataPath("results", "real-stats.json");
const R = JSON.parse(readFileSync(statsPath, "utf8"));
const asJson = args.includes("--json");
const ts = readFileSync(new URL("../../../src/lib/skills/ids72.ts", import.meta.url), "utf8");
const DOMAIN = new Map(
  [...ts.matchAll(/id: "([^"]+)",\s*section: "[^"]+",\s*domain: "([^"]+)"/g)].map((m) => [
    m[1],
    m[2],
  ])
);

const raw = readFileSync(file, "utf8").trim();
const qs = raw.startsWith("[")
  ? JSON.parse(raw)
  : raw
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l));

/** Real stats for a question: skill x level when it has 15+ real questions, else skill, else domain. */
function statsFor(skill, level) {
  const sl = R[`skill_level:${skill}:${level}`];
  const s = R[`skill:${skill}`];
  const d = R[`domain:${DOMAIN.get(skill)}`];
  return {
    fine: sl && sl.n >= 15 ? sl : s && s.n >= 15 ? s : d,
    skill: s && s.n >= 15 ? s : d,
    domain: d,
  };
}
const share = (st, cat, key) => st?.cat?.[cat]?.[key]?.share ?? 0;

function within(name, value, dist, items, { lowOnly = false, highOnly = false } = {}) {
  if (value == null || !dist) return;
  const lo = dist.p5;
  const hi = dist.p95;
  const ok = (highOnly || value >= lo) && (lowOnly || value <= hi);
  items.push({
    item: name,
    pass: ok,
    value: +(+value).toFixed(3),
    target: highOnly ? `≤ ${hi}` : lowOnly ? `≥ ${lo}` : `${lo}–${hi}`,
    median: dist.median,
  });
}
function rule(name, ok, detail, items) {
  items.push({ item: name, pass: !!ok, ...(detail ? { detail } : {}) });
}

function checkOne(q) {
  q.skill72 ??= q.skill_id ?? q.skill;
  const f = features(q);
  const { fine, skill, domain } = statsFor(q.skill72, q.difficulty_level);
  const items = [];
  if (!skill) return { id: q.id, skill: q.skill72, error: "unknown skill" };
  const math = f.section === "math";

  // 1. Format
  if (!f.spr) rule("four answer choices", f.choice_count === 4, `${f.choice_count} choices`, items);
  if (f.spr)
    rule(
      "student-produced response is used in this skill",
      share(skill, "spr", "true") >= 0.02,
      `real share ${share(skill, "spr", "true")}`,
      items
    );
  rule("at most one blank", f.blanks <= 1, `${f.blanks} blanks`, items);
  rule(
    "no raw double hyphen for a dash",
    !/[^-|:]--[^-|:\d]/.test(`${q.passage || ""} ${q.question_text || ""}`),
    null,
    items
  );

  // 2. Stem
  if (!math) {
    const known = skill.stem_templates || {};
    const ok = Object.entries(known).some(([t, v]) => t === f.stem_template && v.share >= 0.01);
    rule("stem matches a real template of this skill", ok, f.stem_template, items);
  } else {
    const known = { ...(domain?.ask_templates || {}), ...(skill.ask_templates || {}) };
    rule(
      "ask sentence matches a recurring real ask (soft)",
      f.ask_template in known,
      f.ask_template,
      items
    );
  }

  if (!math)
    rule(
      "lists use the serial comma (a, b, and c)",
      f.no_serial_comma_lists === 0,
      f.no_serial_comma_lists ? `${f.no_serial_comma_lists} list(s) without it` : null,
      items
    );

  // 3. Passage shape (RW) and stem shape (Math)
  if (!math) {
    within("passage words", f.passage_words, fine.num.passage_words, items);
    within("passage sentences", f.passage_sentences, fine.num.passage_sentences, items);
    within("median sentence length", f.sentence_len_median, fine.num.sentence_len_median, items);
    within("longest sentence", f.sentence_len_max, skill.num.sentence_len_max, items, {
      highOnly: true,
    });
    within("share of long (3+ syllable) words", f.long_word_share, fine.num.long_word_share, items);
    within("Flesch-Kincaid grade", f.fk_grade, fine.num.fk_grade, items);
    within("distinct-word ratio", f.type_token, skill.num.type_token, items);
    for (const p of ["semicolon", "colon", "dash", "paren", "quote"])
      within(
        `passage ${p}s per 100 words`,
        f.passage_words >= 20 ? (100 * f.punct_passage[p]) / f.passage_words : null,
        skill.num[`p_${p}_per100`],
        items,
        { highOnly: true }
      );
  } else {
    within("stem words", f.stem_words, fine.num.stem_words, items);
    within("prose words in stem", f.math.context_words, fine.num.m_context_words, items);
    within("numbers in stem and choices", f.math.numbers, fine.num.m_numbers, items);
    within("most digits in one number", f.math.max_digits, skill.num.m_max_digits, items, {
      highOnly: true,
    });
    within("distinct variables", f.math.var_count, skill.num.m_var_count, items);
  }

  // 4. Choices
  if (!f.spr) {
    within("mean words per choice", f.choice_words_mean, fine.num.choice_words_mean, items);
    within("longest/shortest choice ratio", f.choice_len_ratio, skill.num.choice_len_ratio, items, {
      highOnly: true,
    });
    if (!math) {
      const forms = skill.multi?.choice_form || {};
      const top = Object.entries(forms)[0];
      if (top && top[1].share >= 0.8)
        rule(
          `choices are mostly ${top[0]}`,
          f.choice_forms.filter((x) => x === top[0]).length >= 3,
          f.choice_forms.join(","),
          items
        );
    }
  }

  // 5. Blanks, underlines, pairing, notes, figures: required when real questions (almost) always have them.
  const always = (cat, key = "true") => share(skill, cat, key) >= 0.95;
  const never = (cat, key = "true") => share(skill, cat, key) <= 0.03;
  if (always("has_blank")) rule("has the blank this skill always has", f.blanks === 1, null, items);
  if (never("has_blank")) rule("no blank (this skill never has one)", f.blanks === 0, null, items);
  if (always("blank_at_end"))
    rule(
      "blank sits at the end of the text",
      f.blank_pos?.at_end,
      JSON.stringify(f.blank_pos),
      items
    );
  if (always("has_underline"))
    rule("has the underline this skill always has", f.underlines >= 1, null, items);
  if (never("has_underline")) rule("no underline", f.underlines === 0, null, items);
  if (always("paired")) rule("two texts (Text 1, Text 2)", f.paired, null, items);
  if (never("paired")) rule("a single text", !f.paired, null, items);
  if (always("notes_format")) rule("student-notes format", f.notes_format, null, items);
  if (never("notes_format")) rule("not a notes question", !f.notes_format, null, items);
  const figShares = skill.cat.figure || {};
  const noneShare = figShares.none?.share ?? 0;
  if (noneShare >= 0.97)
    rule("no figure (this skill has none)", f.figure === "none", f.figure, items);
  if (noneShare <= 0.05) rule("has a figure", f.figure !== "none", f.figure, items);
  if (f.figure !== "none")
    rule(
      "figure type is one real questions of this skill use",
      (figShares[f.figure]?.share ?? 0) >= 0.02,
      f.figure,
      items
    );
  if (f.table_rows)
    within("table rows", f.table_rows, skill.num.table_rows || domain?.num.table_rows, items);
  if (f.table_cols)
    within("table columns", f.table_cols, skill.num.table_cols || domain?.num.table_cols, items);

  // 5b. Table totals add up (a written table with a wrong total was caught in a blind round).
  const t = q.figure_table_data;
  if (t?.rows?.length) {
    const num = (x) => {
      const v = Number(String(x).replace(/[,$%\s]/g, ""));
      return Number.isFinite(v) ? v : null;
    };
    const head = (t.header_row || []).map((h) => String(h).toLowerCase());
    const bad = [];
    const totalRowIdx = t.rows.findIndex((r) => /^total/i.test(String(r[0]).trim()));
    if (totalRowIdx >= 0)
      for (let c = 1; c < t.rows[totalRowIdx].length; c++) {
        const vals = t.rows.filter((_, i) => i !== totalRowIdx).map((r) => num(r[c]));
        const tot = num(t.rows[totalRowIdx][c]);
        if (
          tot != null &&
          vals.every((v) => v != null) &&
          Math.abs(vals.reduce((a, b) => a + b, 0) - tot) > 1e-9
        )
          bad.push(`column ${c + 1}`);
      }
    const totalCol = head.findIndex((h) => /^total/.test(h.trim()));
    if (totalCol > 0)
      t.rows.forEach((r, i) => {
        const vals = r.slice(1, totalCol).map(num);
        const tot = num(r[totalCol]);
        if (
          tot != null &&
          vals.every((v) => v != null) &&
          Math.abs(vals.reduce((a, b) => a + b, 0) - tot) > 1e-9
        )
          bad.push(`row ${i + 1}`);
      });
    rule("table totals add up", bad.length === 0, bad.join(", ") || null, items);
  }

  // 6. Math answers
  if (math) {
    rule(
      "answer kind is one real questions of this skill use",
      share(skill, "answer_kind", f.answer_kind) >= 0.03,
      f.answer_kind,
      items
    );
    if (f.answer_abs != null)
      within("size of the answer", f.answer_abs, skill.num.answer_abs, items);
    if (f.answer_den)
      rule(
        "fraction answer has a denominator real questions use (≤ 20 unless the skill shows larger)",
        f.answer_den <= Math.max(20, ...Object.keys(skill.cat.answer_den || {}).map(Number)),
        String(f.answer_den),
        items
      );
  }
  const passed = items.filter((i) => i.pass).length;
  return {
    id: q.id ?? null,
    skill: q.skill72,
    level: q.difficulty_level,
    passed,
    total: items.length,
    score: +(passed / Math.max(1, items.length)).toFixed(3),
    failed: items.filter((i) => !i.pass),
    items,
  };
}

function batchChecks(results, fs) {
  const out = [];
  const n = fs.length;
  if (n < 12) return [{ item: "batch checks need 12+ questions", pass: true }];
  const mc = fs.filter((f) => !f.spr);
  const letters = { A: 0, B: 0, C: 0, D: 0 };
  for (const f of mc) letters[f.correct_letter] = (letters[f.correct_letter] || 0) + 1;
  for (const [L, c] of Object.entries(letters))
    out.push({
      item: `correct answer ${L} share 15–35%`,
      pass: c / mc.length >= 0.15 && c / mc.length <= 0.35,
      value: +(c / mc.length).toFixed(2),
    });
  const longest =
    mc.filter((f) => f.correct_len_rank === "longest").length / Math.max(1, mc.length);
  const realLongest = fs[0].section === "math" ? 0.115 : 0.15;
  out.push({
    item: `correct answer is the single longest choice no more often than real (+10 points; real ${realLongest})`,
    pass: longest <= realLongest + 0.1,
    value: +longest.toFixed(2),
  });
  return out;
}

const results = qs.map(checkOne);
const fs = qs.map((q) => features(q));
const batch = batchChecks(results, fs);
if (asJson) console.log(JSON.stringify({ results, batch }, null, 1));
else {
  for (const r of results) {
    if (r.error) {
      console.log(`${r.id}: ${r.error}`);
      continue;
    }
    console.log(`${r.id ?? "(no id)"} ${r.skill} L${r.level}: ${r.passed}/${r.total}`);
    for (const i of r.failed)
      console.log(
        `   FAIL ${i.item}${i.value !== undefined ? `: ${i.value} (target ${i.target}, real median ${i.median})` : ""}${i.detail ? `: ${i.detail}` : ""}`
      );
  }
  console.log("\nBatch:");
  for (const b of batch)
    console.log(
      `  ${b.pass ? "pass" : "FAIL"} ${b.item}${b.value !== undefined ? `: ${b.value}` : ""}`
    );
}
