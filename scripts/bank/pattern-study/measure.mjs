// Pattern study (2026-11-29), Part A: measures every real live question (and the generated sample) and
// writes distributions per section, domain, skill and skill x level. No database access: it reads the
// JSONL that dump.mjs wrote. Output holds numbers and short stem templates only (no question text).
// Usage: node scripts/bank/pattern-study/measure.mjs <dump-dir> <out-dir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { features } from "./features.mjs";

const [dumpDir, outDir] = process.argv.slice(2);
if (!dumpDir || !outDir) throw new Error("usage: measure.mjs <dump-dir> <out-dir>");
mkdirSync(outDir, { recursive: true });

const SKILLS = parseSkills(
  readFileSync(new URL("../../../src/lib/skills/ids72.ts", import.meta.url), "utf8")
);
const skillInfo = new Map(SKILLS.map((s) => [s.id, s]));

function parseSkills(ts) {
  const out = [];
  const re = /id: "([^"]+)",\s*section: "([^"]+)",\s*domain: "([^"]+)",\s*name: "([^"]+)"/g;
  let m;
  while ((m = re.exec(ts))) out.push({ id: m[1], section: m[2], domain: m[3], name: m[4] });
  return out;
}

const load = (f) =>
  readFileSync(join(dumpDir, f), "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));

// ---------- numeric and categorical metrics pulled from features ----------
const NUM = {
  passage_words: (f) => (f.has_passage ? f.passage_words : null),
  passage_sentences: (f) => (f.has_passage ? f.passage_sentences : null),
  sentence_len_median: (f) => f.sentence_len_median,
  sentence_len_max: (f) => (f.has_passage ? f.sentence_len_max : null),
  stem_words: (f) => f.stem_words,
  choice_words_mean: (f) => (f.choice_count ? f.choice_words_mean : null),
  choice_words_min: (f) => (f.choice_count ? Math.min(...f.choice_words) : null),
  choice_words_max: (f) => (f.choice_count ? Math.max(...f.choice_words) : null),
  choice_len_ratio: (f) => f.choice_len_ratio,
  choice_len_cv: (f) => f.choice_len_cv,
  long_word_share: (f) => (f.passage_words >= 20 ? f.long_word_share : null),
  syll_per_word: (f) => (f.passage_words >= 20 ? f.syll_per_word : null),
  fk_grade: (f) => (f.passage_words >= 20 ? f.fk_grade : null),
  type_token: (f) => (f.passage_words >= 20 ? f.type_token : null),
  hedges_per100: (f) => (f.passage_words >= 20 ? (100 * f.hedges) / f.passage_words : null),
  contrast_per100: (f) =>
    f.passage_words >= 20 ? (100 * f.contrast_words) / f.passage_words : null,
  numbers_in_passage: (f) => (f.has_passage ? f.numbers_in_passage : null),
  table_rows: (f) => (f.table_rows ? f.table_rows : null),
  table_cols: (f) => (f.table_cols ? f.table_cols : null),
  chart_series: (f) => (f.chart_series ? f.chart_series : null),
  blank_rel_pos: (f) => (f.blank_pos ? f.blank_pos.rel : null),
  underline_rel_pos: (f) => f.underline_pos,
};
for (const k of ["semicolon", "colon", "dash", "paren", "quote", "comma"]) {
  NUM[`p_${k}_per100`] = (f) =>
    f.passage_words >= 20 ? (100 * f.punct_passage[k]) / f.passage_words : null;
  NUM[`c_${k}_per_q`] = (f) => (f.choice_count ? f.punct_choices[k] : null);
}
const MNUM = [
  "latex_spans",
  "frac_latex",
  "frac_slash",
  "decimals",
  "numbers",
  "max_digits",
  "percent",
  "money",
  "units",
  "exponents",
  "sqrt",
  "pi",
  "var_count",
  "single_letters",
  "equation_lines",
  "context_words",
];
for (const k of MNUM) NUM[`m_${k}`] = (f) => (f.math ? f.math[k] : null);
NUM.correct_overlap = (f) => f.correct_overlap ?? null;
NUM.wrong_overlap_mean = (f) => f.wrong_overlap_mean ?? null;
NUM.proper_nouns_per100 = (f) => (f.passage_words >= 20 ? f.proper_nouns_per100 : null);
NUM.answer_abs = (f) => (f.answer_abs != null ? f.answer_abs : null);

const CAT = {
  spr: (f) => String(f.spr),
  paired: (f) => String(f.paired),
  has_intro: (f) => String(f.has_intro),
  adapted_from: (f) => String(f.adapted_from),
  year_in_passage: (f) => String(f.year_in_passage),
  notes_format: (f) => String(f.notes_format),
  has_bullets: (f) => String(f.bullets > 0),
  named_researcher: (f) => String(f.named_researcher),
  researcher_role: (f) => String(f.researcher_role),
  study_phrase: (f) => String(f.study_phrase),
  first_person: (f) => String(f.first_person > 0),
  figure: (f) => f.figure,
  figure_has_title: (f) => (f.figure === "none" ? null : String(f.figure_has_title)),
  correct_letter: (f) => f.correct_letter,
  correct_len_rank: (f) => f.correct_len_rank,
  has_blank: (f) => String(f.blanks > 0),
  blank_at_end: (f) => (f.blank_pos ? String(f.blank_pos.at_end) : null),
  has_underline: (f) => String(f.underlines > 0),
  passage_band: (f) =>
    !f.has_passage
      ? "none"
      : f.passage_words < 40
        ? "<40"
        : f.passage_words < 70
          ? "40-69"
          : f.passage_words < 100
            ? "70-99"
            : f.passage_words < 130
              ? "100-129"
              : f.passage_words < 160
                ? "130-159"
                : "160+",
  answer_kind: (f) => f.answer_kind,
  answer_neg: (f) => (f.section === "math" ? String(!!f.answer_neg) : null),
  answer_den: (f) => (f.answer_den ? String(f.answer_den) : null),
  answer_mag: (f) =>
    f.answer_abs == null
      ? null
      : f.answer_abs === 0
        ? "0"
        : f.answer_abs < 1
          ? "<1"
          : f.answer_abs < 10
            ? "1-9"
            : f.answer_abs < 100
              ? "10-99"
              : f.answer_abs < 1000
                ? "100-999"
                : "1000+",
  m_function_notation: (f) => (f.math ? String(f.math.has_function_notation) : null),
  m_inequality: (f) => (f.math ? String(f.math.has_inequality) : null),
  m_system: (f) => (f.math ? String(f.math.has_system) : null),
  m_word_problem: (f) => (f.math ? String(f.math.word_problem) : null),
  correct_overlap_rank: (f) => f.correct_overlap_rank ?? null,
  has_italic: (f) => (f.section === "reading" ? String(f.has_italic) : null),
  choices_order: (f) => f.choices_order ?? null,
  m_typeset_markup: (f) => (f.math ? f.math.typeset_markup : null),
  m_variables: (f) => (f.math ? f.math.variables || "(none)" : null),
};
const MULTI = { choice_form: (f) => f.choice_forms };

function q(sorted, p) {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return +(sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo)).toFixed(3);
}
function dist(vals) {
  const s = vals.filter((v) => v != null && Number.isFinite(v)).sort((a, b) => a - b);
  if (!s.length) return null;
  return {
    n: s.length,
    min: q(s, 0),
    p5: q(s, 0.05),
    q1: q(s, 0.25),
    median: q(s, 0.5),
    q3: q(s, 0.75),
    p95: q(s, 0.95),
    max: q(s, 1),
    mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(3),
  };
}
function shares(vals, top = 25) {
  const c = {};
  let n = 0;
  for (const v of vals) {
    if (v == null) continue;
    c[v] = (c[v] || 0) + 1;
    n++;
  }
  if (!n) return null;
  return Object.fromEntries(
    Object.entries(c)
      .sort((a, b) => b[1] - a[1])
      .slice(0, top)
      .map(([k, v]) => [k, { n: v, share: +(v / n).toFixed(3) }])
  );
}

function summarize(fs) {
  const out = { n: fs.length, num: {}, cat: {}, multi: {} };
  for (const [k, fn] of Object.entries(NUM)) {
    const d = dist(fs.map(fn));
    if (d) out.num[k] = d;
  }
  out.num.sentence_len_all = dist(fs.flatMap((f) => f.sentence_lens));
  out.num.choice_words_each = dist(fs.flatMap((f) => f.choice_words));
  for (const [k, fn] of Object.entries(CAT)) {
    const s = shares(fs.map(fn), k === "m_variables" ? 12 : 25);
    if (s) out.cat[k] = s;
  }
  for (const [k, fn] of Object.entries(MULTI)) {
    const s = shares(fs.flatMap(fn));
    if (s) out.multi[k] = s;
  }
  // Only RECURRING templates (3+ questions) are kept: a one-off template is close to a copy of a question.
  const recurring = (s) => s && Object.fromEntries(Object.entries(s).filter(([, v]) => v.n >= 3));
  out.stem_templates = recurring(
    shares(
      fs.map((f) => f.stem_template),
      40
    )
  );
  out.ask_templates = recurring(
    shares(
      fs.map((f) => f.ask_template),
      40
    )
  );
  out.distinct_stem_templates = new Set(fs.map((f) => f.stem_template)).size;
  return out;
}

function groupStats(rows) {
  const by = new Map();
  const add = (k, f) => {
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(f);
  };
  for (const r of rows) {
    const info = skillInfo.get(r.skill72);
    const f = r.f;
    add(`section:${f.section}`, f);
    if (info) {
      add(`domain:${info.domain}`, f);
      add(`skill:${r.skill72}`, f);
      add(`skill_level:${r.skill72}:${f.level}`, f);
      add(`domain_level:${info.domain}:${f.level}`, f);
    } else add("skill:untagged", f);
    add(`section_level:${f.section}:${f.level}`, f);
  }
  const out = {};
  for (const [k, fs] of [...by.entries()].sort()) out[k] = summarize(fs);
  return out;
}

const real = load("real.jsonl").map((r) => ({ skill72: r.skill72, pool: r.pool, f: features(r) }));
const gen = load("gen.jsonl").map((r) => ({ skill72: r.skill72, f: features(r) }));
const realStats = groupStats(real);
const genStats = groupStats(gen);
writeFileSync(join(outDir, "real-stats.json"), JSON.stringify(realStats));
writeFileSync(join(outDir, "gen-stats.json"), JSON.stringify(genStats));

// Level-of-pool check: practice vs test pool should look alike (held-back exam questions).
const poolStats = groupStats(
  real.map((r) => ({
    ...r,
    skill72: r.skill72,
    f: { ...r.f, section: r.f.section + "/" + r.pool },
  }))
);
writeFileSync(
  join(outDir, "pool-sections.json"),
  JSON.stringify(
    Object.fromEntries(Object.entries(poolStats).filter(([k]) => k.startsWith("section:")))
  )
);

// ---------- real vs generated comparison per skill ----------
const KEYNUM = [
  "passage_words",
  "passage_sentences",
  "sentence_len_median",
  "stem_words",
  "choice_words_mean",
  "choice_len_ratio",
  "long_word_share",
  "fk_grade",
  "type_token",
  "p_comma_per100",
  "p_dash_per100",
  "p_semicolon_per100",
  "m_context_words",
  "m_numbers",
  "m_max_digits",
  "m_var_count",
  "m_exponents",
  "m_frac_slash",
  "answer_abs",
  "correct_overlap",
  "wrong_overlap_mean",
  "proper_nouns_per100",
  "table_rows",
  "table_cols",
];
const KEYCAT = [
  "correct_overlap_rank",
  "choices_order",
  "has_italic",
  "spr",
  "correct_len_rank",
  "correct_letter",
  "figure",
  "answer_kind",
  "answer_neg",
  "m_word_problem",
  "named_researcher",
  "year_in_passage",
  "passage_band",
];
const diffs = [];
for (const key of Object.keys(genStats)) {
  if (!key.startsWith("skill:") && !key.startsWith("section:") && !key.startsWith("domain:"))
    continue;
  const R = realStats[key];
  const G = genStats[key];
  if (!R || !G) continue;
  for (const m of KEYNUM) {
    const r = R.num[m];
    const g = G.num[m];
    if (!r || !g) continue;
    const iqr = Math.max(r.q3 - r.q1, 0.1 * Math.max(Math.abs(r.median), 1));
    const vals = gen
      .filter((x) => inGroup(x, key))
      .map((x) => NUM[m](x.f))
      .filter((v) => v != null);
    const outside = vals.filter((v) => v < r.p5 || v > r.p95).length / Math.max(1, vals.length);
    diffs.push({
      group: key,
      metric: m,
      real_median: r.median,
      real_iqr: [r.q1, r.q3],
      real_p5_p95: [r.p5, r.p95],
      gen_median: g.median,
      gen_iqr: [g.q1, g.q3],
      gen_n: g.n,
      real_n: r.n,
      z: +((g.median - r.median) / iqr).toFixed(2),
      gen_outside_real_p5_p95: +outside.toFixed(3),
    });
  }
  for (const m of KEYCAT) {
    const r = R.cat[m];
    const g = G.cat[m];
    if (!r || !g) continue;
    const keys = new Set([...Object.keys(r), ...Object.keys(g)]);
    let tv = 0;
    const detail = {};
    for (const k of keys) {
      const a = r[k]?.share || 0;
      const b = g[k]?.share || 0;
      tv += Math.abs(a - b) / 2;
      if (Math.abs(a - b) >= 0.05) detail[k] = { real: a, gen: b };
    }
    diffs.push({
      group: key,
      metric: m,
      total_variation: +tv.toFixed(3),
      detail,
      gen_n: G.n,
      real_n: R.n,
    });
  }
}
function inGroup(x, key) {
  const [kind, val] = key.split(/:(.*)/s);
  if (kind === "skill") return x.skill72 === val;
  if (kind === "section") return x.f.section === val;
  if (kind === "domain") return skillInfo.get(x.skill72)?.domain === val;
  return false;
}
writeFileSync(join(outDir, "real-vs-gen.json"), JSON.stringify(diffs, null, 0));
console.log(
  `measured real ${real.length}, generated ${gen.length}; groups real ${Object.keys(realStats).length}, gen ${Object.keys(genStats).length}; diffs ${diffs.length}`
);
