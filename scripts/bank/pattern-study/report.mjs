// Pattern study (2026-11-29), Part A report: turns results/*.json into readable Markdown: one numbers
// sheet per skill (results/skills/<id>.md), one per section and domain (results/overview.md) and the
// real-versus-generated comparison (results/real-vs-generated.md).
// Usage: node scripts/bank/pattern-study/report.mjs <results-dir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const R = JSON.parse(readFileSync(join(dir, "real-stats.json"), "utf8"));
const G = JSON.parse(readFileSync(join(dir, "gen-stats.json"), "utf8"));
const D = JSON.parse(readFileSync(join(dir, "real-vs-gen.json"), "utf8"));
const ts = readFileSync(new URL("../../../src/lib/skills/ids72.ts", import.meta.url), "utf8");
const SK = [];
for (const m of ts.matchAll(
  /id: "([^"]+)",\s*section: "([^"]+)",\s*domain: "([^"]+)",\s*name: "([^"]+)"/g
))
  SK.push({ id: m[1], section: m[2], domain: m[3], name: m[4] });
mkdirSync(join(dir, "skills"), { recursive: true });

const LABEL = {
  passage_words: "Passage words",
  passage_sentences: "Passage sentences",
  sentence_len_median: "Median sentence length (words) per passage",
  sentence_len_all: "Every sentence's length (words)",
  sentence_len_max: "Longest sentence per passage",
  stem_words: "Question (stem) words",
  choice_words_mean: "Mean words per choice",
  choice_words_each: "Words in each choice",
  choice_words_min: "Shortest choice (words)",
  choice_words_max: "Longest choice (words)",
  choice_len_ratio: "Longest / shortest choice (characters)",
  choice_len_cv: "Choice length spread (coefficient of variation)",
  long_word_share: "Share of 3+ syllable words",
  syll_per_word: "Syllables per word",
  fk_grade: "Flesch-Kincaid grade",
  type_token: "Distinct-word ratio",
  hedges_per100: "Hedge words per 100 words",
  contrast_per100: "Contrast words per 100 words",
  numbers_in_passage: "Numbers in passage",
  table_rows: "Table rows",
  table_cols: "Table columns",
  chart_series: "Graph series",
  blank_rel_pos: "Blank position (0 start, 1 end)",
  underline_rel_pos: "Underline start position (0 start, 1 end)",
  answer_abs: "Size of the numeric answer",
  correct_overlap: "Correct choice: share of its words found in the passage",
  wrong_overlap_mean: "Wrong choices: share of their words found in the passage",
  proper_nouns_per100: "Capitalized names per 100 words",
  m_context_words: "Prose words in stem (2+ letter words)",
  m_numbers: "Numbers in stem and choices",
  m_max_digits: "Most digits in one number",
  m_equation_lines: "Lines in the stem that are equations",
  m_single_letters: "Single-letter symbols",
  m_pi: "Pi",
  m_latex_spans: "Math spans in stem and choices",
  m_var_count: "Distinct variables",
  m_frac_latex: "Typeset fractions",
  m_frac_slash: "Slash fractions",
  m_decimals: "Decimals",
  m_percent: "Percent mentions",
  m_money: "Money mentions",
  m_units: "Unit words",
  m_exponents: "Exponents",
  m_sqrt: "Square roots",
};
const fmt = (d) =>
  d
    ? `${d.median} (middle half ${d.q1}–${d.q3}; 90% ${d.p5}–${d.p95}; range ${d.min}–${d.max}; n ${d.n})`
    : "–";
const pc = (x) => `${Math.round(x * 100)}%`;
const shareLine = (s, top = 8) =>
  s
    ? Object.entries(s)
        .slice(0, top)
        .map(([k, v]) => `${k} ${pc(v.share)}`)
        .join(", ")
    : "–";

function numBlock(st, keys) {
  return keys
    .filter((k) => st.num[k])
    .map((k) => `| ${LABEL[k] || k} | ${fmt(st.num[k])} |`)
    .join("\n");
}
const RW_KEYS = [
  "passage_words",
  "passage_sentences",
  "sentence_len_all",
  "sentence_len_median",
  "sentence_len_max",
  "stem_words",
  "choice_words_each",
  "choice_words_mean",
  "choice_len_ratio",
  "choice_len_cv",
  "fk_grade",
  "long_word_share",
  "type_token",
  "hedges_per100",
  "contrast_per100",
  "numbers_in_passage",
  "blank_rel_pos",
  "underline_rel_pos",
  "table_rows",
  "table_cols",
  "chart_series",
  "p_comma_per100",
  "p_semicolon_per100",
  "p_colon_per100",
  "p_dash_per100",
  "p_paren_per100",
  "p_quote_per100",
  "correct_overlap",
  "wrong_overlap_mean",
  "proper_nouns_per100",
  "c_comma_per_q",
  "c_semicolon_per_q",
  "c_colon_per_q",
  "c_dash_per_q",
  "c_quote_per_q",
];
const M_KEYS = [
  "stem_words",
  "m_context_words",
  "m_numbers",
  "m_max_digits",
  "m_equation_lines",
  "m_single_letters",
  "m_var_count",
  "choice_words_each",
  "choice_len_ratio",
  "answer_abs",
  "m_frac_latex",
  "m_frac_slash",
  "m_decimals",
  "m_percent",
  "m_money",
  "m_units",
  "m_exponents",
  "m_sqrt",
  "table_rows",
  "table_cols",
  "chart_series",
  "passage_words",
];
const RW_CATS = [
  "passage_band",
  "paired",
  "has_intro",
  "adapted_from",
  "year_in_passage",
  "notes_format",
  "has_bullets",
  "named_researcher",
  "researcher_role",
  "study_phrase",
  "first_person",
  "has_blank",
  "blank_at_end",
  "has_underline",
  "figure",
  "figure_has_title",
  "correct_letter",
  "correct_len_rank",
  "correct_overlap_rank",
  "has_italic",
];
const M_CATS = [
  "spr",
  "answer_kind",
  "answer_neg",
  "answer_mag",
  "answer_den",
  "m_word_problem",
  "m_function_notation",
  "m_inequality",
  "m_system",
  "m_variables",
  "m_typeset_markup",
  "choices_order",
  "figure",
  "figure_has_title",
  "correct_letter",
  "correct_len_rank",
];
const LEVEL_KEYS_RW = [
  "passage_words",
  "sentence_len_median",
  "choice_words_mean",
  "choice_len_ratio",
  "fk_grade",
  "long_word_share",
  "type_token",
];
const LEVEL_KEYS_M = [
  "stem_words",
  "m_context_words",
  "m_numbers",
  "m_max_digits",
  "m_var_count",
  "choice_words_mean",
  "answer_abs",
];

function levelTable(prefix, keys, catKeys) {
  const rows = [];
  for (let l = 1; l <= 7; l++) {
    const st = R[`${prefix}:${l}`];
    if (!st) continue;
    rows.push(
      `| ${l} | ${st.n} | ${keys.map((k) => (st.num[k] ? st.num[k].median : "–")).join(" | ")} | ${catKeys.map((k) => (st.cat[k] ? shareLine(st.cat[k], 3) : "–")).join(" | ")} |`
    );
  }
  return `| Level | n | ${keys.map((k) => LABEL[k] || k).join(" | ")} | ${catKeys.join(" | ")} |\n|${"---|".repeat(2 + keys.length + catKeys.length)}\n${rows.join("\n")}`;
}

function templates(st) {
  if (!st.stem_templates || !Object.keys(st.stem_templates).length)
    return "_No template recurs 3 or more times._";
  return Object.entries(st.stem_templates)
    .slice(0, 25)
    .map(([t, v]) => `- (${v.n}, ${pc(v.share)}) ${t}`)
    .join("\n");
}
function asks(st) {
  if (!st.ask_templates || !Object.keys(st.ask_templates).length)
    return "_None recurs 3 or more times._";
  return Object.entries(st.ask_templates)
    .slice(0, 20)
    .map(([t, v]) => `- (${v.n}, ${pc(v.share)}) ${t}`)
    .join("\n");
}

function genSection(key) {
  const rows = D.filter((d) => d.group === key);
  if (!rows.length) return "_No old generated questions for this skill._";
  const num = rows.filter((d) => d.z !== undefined).sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
  const cat = rows
    .filter((d) => d.total_variation !== undefined)
    .sort((a, b) => b.total_variation - a.total_variation);
  const g = G[key];
  return `Generated sample: ${g ? g.n : 0} questions.\n\n| Measure | Real median (middle half) | Generated median (middle half) | Gap in real middle-halves | Generated outside real 90% |\n|---|---|---|---|---|\n${num
    .map(
      (d) =>
        `| ${LABEL[d.metric] || d.metric} | ${d.real_median} (${d.real_iqr.join("–")}) | ${d.gen_median} (${d.gen_iqr.join("–")}) | ${d.z} | ${pc(d.gen_outside_real_p5_p95)} |`
    )
    .join("\n")}\n\n${cat
    .filter((d) => d.total_variation >= 0.1)
    .map(
      (d) =>
        `- **${d.metric}** differs by ${pc(d.total_variation)}: ${Object.entries(d.detail)
          .map(([k, v]) => `${k} real ${pc(v.real)} vs generated ${pc(v.gen)}`)
          .join("; ")}`
    )
    .join("\n")}`;
}

for (const s of SK) {
  const key = `skill:${s.id}`;
  const st = R[key];
  if (!st) continue;
  const math = s.section === "Math";
  const levels = [1, 2, 3, 4, 5, 6, 7]
    .map((l) => `${l}: ${R[`skill_level:${s.id}:${l}`]?.n || 0}`)
    .join(", ");
  const md = `# ${s.name} (\`${s.id}\`): measured numbers\n\n${s.section} / ${s.domain}. Real live questions: **${st.n}**${st.n < 30 ? " (few: lean on the domain's numbers too)" : ""}. By level: ${levels}.\nMade by \`scripts/bank/pattern-study/report.mjs\` from the whole bank; numbers are median (middle half; middle 90%; range; n).\n\n## Stem templates (3+ uses; numbers shown as #, math as [math], quoted words as "Q")\n\n${templates(st)}\n\n${math ? `## The ask (last sentence; letters shown as V)\n\n${asks(st)}\n\n` : ""}## Distributions\n\n| Measure | Value |\n|---|---|\n${numBlock(st, math ? M_KEYS : RW_KEYS)}\n\n## Shares\n\n${(math
    ? M_CATS
    : RW_CATS
  )
    .filter((k) => st.cat[k])
    .map((k) => `- **${k}**: ${shareLine(st.cat[k], 10)}`)
    .join(
      "\n"
    )}\n${st.multi.choice_form ? `- **choice_form** (every choice): ${shareLine(st.multi.choice_form)}` : ""}\n\n## Level 1 to 7 (medians)\n\n${levelTable(`skill_level:${s.id}`, math ? LEVEL_KEYS_M : LEVEL_KEYS_RW, math ? ["spr", "answer_kind"] : ["correct_len_rank"])}\n\n## Real versus old generated\n\n${genSection(key)}\n`;
  writeFileSync(join(dir, "skills", `${s.id}.md`), md);
}

// Overview: sections and domains.
const groups = Object.keys(R).filter((k) => k.startsWith("section:") || k.startsWith("domain:"));
let ov = `# Measured patterns: sections and domains\n\nMade by \`report.mjs\` from all ${R["section:reading"].n + R["section:math"].n} real live questions. Median (middle half; middle 90%; range; n).\n`;
for (const k of groups) {
  const st = R[k];
  const math =
    k === "section:math" ||
    [
      "Algebra",
      "Advanced Math",
      "Problem-Solving and Data Analysis",
      "Geometry and Trigonometry",
    ].some((d) => k.endsWith(d));
  ov += `\n## ${k.replace(/^\w+:/, "")} (${st.n} questions; ${st.distinct_stem_templates} distinct stems)\n\n| Measure | Value |\n|---|---|\n${numBlock(st, math ? M_KEYS : RW_KEYS)}\n\n${(math
    ? M_CATS
    : RW_CATS
  )
    .filter((c) => st.cat[c])
    .map((c) => `- **${c}**: ${shareLine(st.cat[c], 10)}`)
    .join(
      "\n"
    )}\n\nTop stems:\n\n${templates(st).split("\n").slice(0, 12).join("\n")}\n\nLevels:\n\n${levelTable(k.startsWith("section:") ? `section_level:${k.slice(8)}` : `domain_level:${k.slice(7)}`, math ? LEVEL_KEYS_M : LEVEL_KEYS_RW, [])}\n`;
}
writeFileSync(join(dir, "overview.md"), ov);

// Real vs generated, whole picture.
const num = D.filter((d) => d.z !== undefined && d.gen_n >= 20 && d.real_n >= 20);
const big = [...num].sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
let rv = `# Real versus old generated questions\n\nThe ~29,000 old generated questions are hidden. Sample measured: up to 80 per skill (29 Math skills have 1,000 generated each; Reading and Writing has only about 7 per skill, 232 in all). "Gap" is (generated median − real median) ÷ the real middle-half width: 1 means a whole middle-half away.\n\n## Section level\n\n`;
for (const sec of ["section:reading", "section:math"]) {
  rv += `### ${sec.slice(8)}\n\n| Measure | Real median (middle half) | Generated median (middle half) | Gap | Generated outside real 90% |\n|---|---|---|---|---|\n${num
    .filter((d) => d.group === sec)
    .sort((a, b) => Math.abs(b.z) - Math.abs(a.z))
    .map(
      (d) =>
        `| ${LABEL[d.metric] || d.metric} | ${d.real_median} (${d.real_iqr.join("–")}) | ${d.gen_median} (${d.gen_iqr.join("–")}) | ${d.z} | ${pc(d.gen_outside_real_p5_p95)} |`
    )
    .join("\n")}\n\n${D.filter((d) => d.group === sec && d.total_variation >= 0.08)
    .map(
      (d) =>
        `- **${d.metric}** differs by ${pc(d.total_variation)}: ${Object.entries(d.detail)
          .map(([k, v]) => `${k} real ${pc(v.real)} vs generated ${pc(v.gen)}`)
          .join("; ")}`
    )
    .join("\n")}\n\n`;
}
rv += `## Largest gaps by skill (n ≥ 20 on both sides)\n\n| Skill | Measure | Real median (middle half) | Generated median | Gap | Generated outside real 90% |\n|---|---|---|---|---|---|\n${big
  .filter((d) => d.group.startsWith("skill:"))
  .slice(0, 60)
  .map(
    (d) =>
      `| ${d.group.slice(6)} | ${LABEL[d.metric] || d.metric} | ${d.real_median} (${d.real_iqr.join("–")}) | ${d.gen_median} | ${d.z} | ${pc(d.gen_outside_real_p5_p95)} |`
  )
  .join("\n")}\n`;
writeFileSync(join(dir, "real-vs-generated.md"), rv);
console.log("wrote", SK.length, "skill sheets, overview.md, real-vs-generated.md");
