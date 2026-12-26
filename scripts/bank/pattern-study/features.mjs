// Pattern study (2026-11-29): measurable features of one question. Shared by measure.mjs (the bank study)
// and check-question.mjs (the automatic checker for new questions), so both measure the same way.
// Input: one question object shaped like dump.mjs writes (passage_intro, passage, passage_a, passage_b,
// question_text, choices[{letter,text}], correct_answer, answer_format, figure_*).

const MATH_RE = /\$\$[\s\S]*?\$\$|\$[^$]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g;
const MARK_RE = /\[\[\/?[ui]\]\]|<\/?[ui]>/g;

export const stripMath = (s) => (s || "").replace(MATH_RE, " MATH ");
export const stripMarks = (s) => (s || "").replace(MARK_RE, "");

/** Plain prose words (math spans count as one token "MATH"). */
export function words(s) {
  const t = stripMarks(stripMath(s))
    .replace(/_{2,}|-{5,}/g, " ")
    .replace(/[|]/g, " ");
  return t.match(/[A-Za-z0-9][A-Za-z0-9'’.,%-]*/g)?.map((w) => w.replace(/[.,]+$/, "")) || [];
}

/** Sentences: split on . ? ! followed by space and capital/quote, ignoring common abbreviations. */
export function sentences(s) {
  const t = stripMarks(stripMath(s || ""))
    .replace(/\b(e\.g|i\.e|et al|Dr|Mr|Mrs|Ms|St|vs|U\.S|ca|No|Fig|approx)\./gi, (m) =>
      m.replace(/\./g, "§")
    )
    .replace(/[ \t]+/g, " ")
    .trim();
  if (!t) return [];
  return t
    .split(/\n+/)
    .flatMap((line) =>
      line.replace(/^\s*[-•]\s*/, "").split(/(?<=[.?!]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/)
    )
    .map((x) => x.trim())
    .filter((x) => words(x).length > 0);
}

export function syllables(w) {
  w = w.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const m = w.match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

const per100 = (n, w) => (w ? (100 * n) / w : 0);
const count = (s, re) => ((s || "").match(re) || []).length;

export function punctuation(s) {
  const t = stripMath(s || "");
  return {
    semicolon: count(t, /;/g),
    colon: count(t.replace(/\d:\d/g, ""), /:/g),
    dash: count(t, /—|–|(?<![-|:])--(?![-|:])/g),
    paren: count(t, /\(/g),
    quote: Math.floor(count(t, /["“”]/g) / 2),
    comma: count(t, /,/g),
    question: count(t, /\?/g),
    exclaim: count(t, /!/g),
  };
}

export const passageText = (q) =>
  [q.passage_intro, q.passage, q.passage_a, q.passage_b].filter(Boolean).join("\n\n");

/** Many RW rows keep the passage inside question_text, followed by the question. Split it. Reading: the
 *  stem is the final question sentence, plus a "The student wants..." goal sentence just before it. */
export function splitStem(q) {
  const qt = (q.question_text || "").trim();
  if (passageText(q)) return { passage: passageText(q), stem: qt };
  if (q.subject !== "math") {
    const m = qt.match(/(?:^|[\n.?!”"]\s*)((?:The student wants[^?]*?\.\s+)?[A-Z][^.?!\n]*\?)\s*$/);
    if (m && m.index !== undefined) {
      const stem = m[1].trim();
      return { passage: qt.slice(0, qt.length - m[0].length + m[0].indexOf(m[1])).trim(), stem };
    }
  }
  const parts = qt.split(/\n\s*\n/);
  if (parts.length > 1) {
    const stem = parts.pop().trim();
    return { passage: parts.join("\n\n"), stem };
  }
  return { passage: "", stem: qt };
}

/** Normalize a stem to a template: numbers -> #, math -> M, quoted spans -> "Q", names of texts kept. */
export function stemTemplate(stem) {
  return stripMarks(stem || "")
    .replace(/The student wants to [^.?]*\./, "The student wants to GOAL.")
    .replace(MATH_RE, "[math]")
    .replace(/[“"][^”"]{1,200}[”"]/g, '"Q"')
    .replace(/\b\d[\d,.]*\b/g, "#")
    .replace(/\s+/g, " ")
    .trim();
}

/** The last sentence of a stem (the ask), normalized harder for Math: single letters -> V. */
export function askTemplate(stem, section) {
  const t = stemTemplate(stem);
  const ss = t.split(/(?<=[.?!])\s+(?=[A-Z])/);
  let a = ss[ss.length - 1] || t;
  if (section === "math")
    a = a
      .replace(/\b[a-zA-Z]\b(?!')/g, "V")
      .replace(/\[math\](\s*,?\s*\[math\])+/g, "[math]")
      .replace(/V(\s*,?\s*V)+/g, "V");
  return a;
}

function numberKind(raw) {
  const s0 = String(raw ?? "")
    .replace(/\$|\\\(|\\\)/g, "")
    .replace(/\\dfrac|\\frac/g, "frac")
    .trim();
  const s = s0.replace(/^\((-?\d+)\)\/\((\d+)\)$/, "$1/$2");
  if (!s) return { kind: "empty" };
  const f = s.match(/^(-|−)?frac\{(\d+)\}\{(\d+)\}$/) || s.match(/^(-|−)?(\d+)\s*\/\s*(\d+)$/);
  if (f)
    return {
      kind: "fraction",
      neg: !!f[1],
      value: (f[1] ? -1 : 1) * (Number(f[2]) / Number(f[3])),
      den: Number(f[3]),
    };
  const n = s
    .replace(/,/g, "")
    .replace(/−/g, "-")
    .match(/^-?\d*\.?\d+$/);
  if (n) {
    const v = Number(n[0]);
    return {
      kind: Number.isInteger(v) && !n[0].includes(".") ? "integer" : "decimal",
      neg: v < 0,
      value: v,
    };
  }
  if (/[a-z]/i.test(s) && /[=<>]/.test(s)) return { kind: "equation" };
  if (/sqrt|√|pi|π/.test(s)) return { kind: "radical_or_pi" };
  if (/[a-z]/i.test(s)) return { kind: "expression" };
  return { kind: "other" };
}

/** Choice form for RW: quote, fragment, full sentence, single word/phrase. */
function choiceForm(t) {
  const s = stripMarks(t || "").trim();
  const w = words(s).length;
  if (/^[“"]/.test(s)) return "quotation";
  if (w <= 3) return "word_or_short_phrase";
  if (
    /^(To|It|They|The|A|An|This|These|He|She|In|By|Some|Most|Many|Only)\b/.test(s) &&
    /[.?!]["”]?$/.test(s)
  )
    return "full_sentence";
  if (/^[A-Z]/.test(s) && /[.?!]["”]?$/.test(s)) return "full_sentence";
  if (/^[a-z]/.test(s)) return "lowercase_fragment";
  return "fragment";
}

export function features(q) {
  const section = q.subject === "math" ? "math" : "reading";
  const { passage, stem } = splitStem(q);
  const pw = words(passage);
  const ps = sentences(passage);
  const sentLens = ps.map((s) => words(s).length);
  const sw =
    q.subject === "math" ? toPlain(stem).match(/[A-Za-z]{2,}|\d[\d,.]*/g) || [] : words(stem);
  const choices = (q.choices || []).filter((c) => c.text != null || c.table);
  const cw = choices.map((c) =>
    q.subject === "math"
      ? (toPlain(c.text).match(/[A-Za-z]{2,}|\d[\d,.]*|[a-zA-Z]/g) || []).length
      : words(c.text || "").length
  );
  const cchars = choices.map((c) =>
    q.subject === "math"
      ? toPlain(c.text).replace(/\s+/g, "").length
      : stripMarks(c.text || "").trim().length
  );
  const correctIdx = choices.findIndex((c) => c.letter === q.correct_answer);
  const f = {
    section,
    level: q.difficulty_level,
    spr: q.answer_format === "numeric_entry" || choices.length === 0,
    has_passage: pw.length > 0,
    passage_words: pw.length,
    passage_sentences: ps.length,
    sentence_len_median: median(sentLens),
    sentence_len_max: sentLens.length ? Math.max(...sentLens) : 0,
    sentence_len_min: sentLens.length ? Math.min(...sentLens) : 0,
    sentence_lens: sentLens,
    paired: !!(q.passage_a && q.passage_b) || /\bText 1\b[\s\S]*\bText 2\b/.test(passage),
    has_intro:
      !!q.passage_intro ||
      /^(The following text|This text is adapted|The following is)/i.test(passage),
    adapted_from: /adapted from|is from (a|the) \d{4}|is from [A-Z]/i.test(passage),
    year_in_passage: /\b(1[5-9]\d\d|20[0-2]\d)\b/.test(stripMath(passage)),
    notes_format:
      /while researching a topic, a student has taken the following notes|following notes/i.test(
        passage + " " + stem
      ),
    bullets: count(passage, /^\s*[-•]\s/gm),
    stem_words: sw.length,
    stem_template: stemTemplate(stem),
    ask_template: askTemplate(stem, section),
    choice_count: choices.length,
    choice_words: cw,
    choice_chars: cchars,
    choice_words_mean: cw.length ? cw.reduce((a, b) => a + b, 0) / cw.length : 0,
    choice_len_ratio:
      cchars.length && Math.min(...cchars) > 0 ? Math.max(...cchars) / Math.min(...cchars) : null,
    choice_len_cv: cv(cchars),
    correct_letter: choices.length ? q.correct_answer : null,
    correct_len_rank: correctIdx >= 0 ? lenRank(cchars, correctIdx) : null,
    choice_forms: choices.map((c) => choiceForm(c.text)),
    choice_has_table: choices.some((c) => c.table),
    blanks: count(passage + "\n" + stem, /_{2,}|(?<=\s)-{5,}(?=\s|$)/g),
    blank_pos: blankPos(passage),
    underlines: count(passage, /\[\[u\]\]|<u>/g),
    underline_pos: underlinePos(passage),
    figure: figureKind(q),
    table_rows: q.figure_table_data?.rows?.length || 0,
    table_cols:
      q.figure_table_data?.header_row?.length || q.figure_table_data?.rows?.[0]?.length || 0,
    table_has_caption: !!q.figure_table_data?.caption,
    chart_series: q.figure_chart_data?.series?.length || q.figure_spec?.series?.length || 0,
    figure_spec_type: q.figure_spec?.type || q.figure_chart_data?.kind || null,
    figure_has_title: !!(
      q.figure_chart_data?.title ||
      q.figure_spec?.title ||
      q.figure_table_data?.caption
    ),
    punct_passage: punctuation(passage),
    punct_choices: punctuation(choices.map((c) => c.text || "").join(" ")),
    choice_total_words: cw.reduce((a, b) => a + b, 0),
    long_word_share: pw.length ? pw.filter((w) => syllables(w) >= 3).length / pw.length : 0,
    syll_per_word: pw.length ? pw.reduce((a, w) => a + syllables(w), 0) / pw.length : 0,
    fk_grade:
      pw.length && ps.length
        ? 0.39 * (pw.length / ps.length) +
          11.8 * (pw.reduce((a, w) => a + syllables(w), 0) / pw.length) -
          15.59
        : null,
    type_token: pw.length ? new Set(pw.map((w) => w.toLowerCase())).size / pw.length : 0,
    first_person: count(stripMath(passage), /\b(I|me|my|we|our|us)\b/g),
    named_researcher:
      /\b[A-Z][a-z]+(?:\s[A-Z][a-z]+)?\s(?:and (?:her|his|their) colleagues|and colleagues|et al\.?|and [A-Z][a-z]+ [A-Z][a-z]+)/.test(
        passage
      ),
    researcher_role:
      /\b(biologist|ecologist|historian|economist|sociologist|psychologist|chemist|physicist|geologist|astronomer|anthropologist|archaeologist|linguist|researchers?|scientists?|scholars?|paleontologist|botanist|zoologist|engineer|critic|philosopher)\b/i.test(
        passage
      ),
    study_phrase:
      /\b(in a (\d{4} )?study|a study|conducted|experiment|surveyed|hypothesi[sz]e)/i.test(passage),
    hedges: count(
      passage,
      /\b(may|might|could|suggests?|likely|possibly|perhaps|appears?|seems?|tends?)\b/gi
    ),
    contrast_words: count(
      passage,
      /\b(however|but|although|though|yet|whereas|while|nevertheless|despite)\b/gi
    ),
    numbers_in_passage: count(stripMath(passage), /\b\d[\d,.]*\b/g),
    math: section === "math" ? mathFeatures(q, stem, choices) : null,
    answer_kind: null,
  };
  // Word reuse: share of each choice's content words that appear in the passage; where the correct one ranks.
  const STOP = new Set(
    "the a an of to in and or for on at by with from as is are was were be been that this these those it its their his her which who what how than more most not can could would will about into also such".split(
      " "
    )
  );
  const content = (t) =>
    words(t)
      .map((w) => w.toLowerCase())
      .filter((w) => w.length > 2 && !STOP.has(w));
  const pset = new Set(content(passage));
  if (pset.size && choices.length === 4 && correctIdx >= 0) {
    const ov = choices.map((c) => {
      const cw2 = content(c.text || "");
      return cw2.length ? cw2.filter((w) => pset.has(w)).length / cw2.length : 0;
    });
    f.choice_overlap = ov.map((x) => +x.toFixed(2));
    f.correct_overlap_rank = lenRank(ov, correctIdx);
    f.correct_overlap = ov[correctIdx];
    f.wrong_overlap_mean = (ov.reduce((a, b) => a + b, 0) - ov[correctIdx]) / 3;
  }
  f.proper_nouns_per100 = pw.length
    ? (100 * (stripMath(passage).match(/(?<![.?!:]\s|^|\n|“|")\b[A-Z][a-z]{2,}/g) || []).length) /
      pw.length
    : 0;
  // Serial (Oxford) comma: real passages write "a, b, and c" (383 single-word lists) far more than "a, b and c" (37).
  f.serial_comma_lists = (passage.match(/\b[a-z]+, [a-z]+, (and|or) [a-z]+\b/g) || []).length;
  f.no_serial_comma_lists = (passage.match(/\b[a-z]+, [a-z]+ (and|or) [a-z]+\b/g) || []).length;
  f.has_italic = /\[\[i\]\]|<i>/.test(passage);
  if (section === "math") {
    const nums = choices
      .map((c) => toPlain(c.text).replace(/,/g, "").replace(/−/g, "-").trim())
      .map((t) => (/^-?\d*\.?\d+$/.test(t) ? Number(t) : null));
    f.choices_order =
      choices.length === 4 && nums.every((x) => x !== null)
        ? nums.every((x, i) => i === 0 || x >= nums[i - 1])
          ? "ascending"
          : nums.every((x, i) => i === 0 || x <= nums[i - 1])
            ? "descending"
            : "unordered"
        : choices.length
          ? "not_all_numbers"
          : null;
  }
  if (section === "math") {
    const ans = f.spr ? q.correct_answer : choices[correctIdx]?.text;
    const k = numberKind(ans);
    f.answer_kind = k.kind;
    f.answer_neg = !!k.neg;
    f.answer_abs = k.value != null ? Math.abs(k.value) : null;
    f.answer_den = k.den || null;
  }
  return f;
}

/** Math as the student sees it: delimiters dropped, \\frac{a}{b} -> a/b, \\$ -> $, commands removed.
 *  Real questions mix plain Unicode, \\(...\\) and $...$, so every Math measure works on this text. */
export function toPlain(s) {
  return (s || "")
    .replace(/\\\$/g, "§DOLLAR§")
    .replace(/\$\$|\$|\\\(|\\\)|\\\[|\\\]/g, " ")
    .replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)")
    .replace(/\\sqrt\{([^{}]*)\}/g, "√($1)")
    .replace(/\\(pi)\b/g, "π")
    .replace(/\\(le|leq)\b/g, "≤")
    .replace(/\\(ge|geq)\b/g, "≥")
    .replace(/\\(cdot|times)\b/g, "×")
    .replace(/\\(left|right|text|mathrm|,|;|!|quad)/g, " ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}]/g, "")
    .replace(/§DOLLAR§/g, "$")
    .replace(/[ \t]+/g, " ");
}

function mathFeatures(q, stem, choices) {
  const plainStem = toPlain(stem);
  const all = toPlain([stem, ...choices.map((c) => c.text || "")].join(" \n "));
  const prose = (t) =>
    (t.match(/[A-Za-z]{2,}/g) || []).filter((w) => !/^(sin|cos|tan|log|ln)$/.test(w));
  const letters = all.match(/(?<![A-Za-z'’])[a-zA-Z](?![A-Za-z'’])/g) || [];
  const vars = new Set();
  for (const m of all.matchAll(/(?<![A-Za-z'’])([a-zA-Z])(?![A-Za-z'’])/g)) {
    const v = m[1];
    if (v === "a" || v === "A" || v === "I") {
      const around = all.slice(Math.max(0, m.index - 2), m.index + 3);
      if (!/[=+\-−×*/^()<>≤≥\d]/.test(around)) continue;
    }
    vars.add(v);
  }
  return {
    typeset_markup: /\$|\\\(/.test(stem + choices.map((c) => c.text || "").join(" "))
      ? "latex"
      : /[²³√π≤≥−]/.test(stem)
        ? "unicode"
        : "plain",
    latex_spans: count(stem + choices.map((c) => c.text || "").join(" "), MATH_RE),
    frac_latex: count(stem + choices.map((c) => c.text || "").join(" "), /\\d?frac/g),
    frac_slash: count(all, /\)?\/\(?\d/g),
    decimals: count(all, /\d\.\d/g),
    numbers: count(all, /\d[\d,]*(\.\d+)?/g),
    max_digits: Math.max(
      0,
      ...(all.match(/\d[\d,]*(\.\d+)?/g) || []).map((n) => n.replace(/\D/g, "").length)
    ),
    percent: count(all, /%|percent/g),
    money: count(all, /\$\s?\d|dollars?|cents?/g),
    units: count(
      all,
      /\b(meters?|centimeters?|millimeters?|kilometers?|inches|inch|feet|foot|miles?|yards?|grams?|kilograms?|pounds?|ounces?|liters?|milliliters?|gallons?|quarts?|cups?|seconds?|minutes?|hours?|days?|weeks?|months?|years?|degrees?|square|cubic)\b/gi
    ),
    exponents: count(all, /\^|[²³]/g),
    sqrt: count(all, /√/g),
    pi: count(all, /π/g),
    variables: [...vars].sort().join(""),
    var_count: vars.size,
    single_letters: letters.length,
    equation_lines: count(plainStem, /^[^\n]*=[^\n]*$/gm),
    context_words: prose(plainStem).length,
    has_function_notation: /\b[fghpqrstvwPQRSTVW]\s*\(\s*[a-z0-9−-]/.test(all),
    has_inequality: /[<>≤≥]/.test(all),
    has_system: /system of (linear )?equations|system of inequalities|following system/i.test(all),
    word_problem: prose(plainStem).length >= 25,
  };
}

function figureKind(q) {
  if (q.figure_table_data) return "table";
  if (q.figure_spec?.type) return "graph:" + q.figure_spec.type;
  if (q.figure_chart_data) return "chart:" + (q.figure_chart_data.kind || "?");
  if (q.figure_geometry_data) return "geometry:" + (q.figure_geometry_data.kind || "?");
  if (q.image_url || q.image_alt) return "image";
  if (/\n\s*\|.*\|/.test(q.question_text || "") || /\n\s*\|.*\|/.test(q.passage || ""))
    return "markdown_table";
  return "none";
}

function blankPos(passage) {
  const m = passage.search(/_{2,}|(?<=\s)-{5,}(?=\s|$)/);
  if (m < 0) return null;
  const rest = passage
    .slice(m)
    .replace(/^[_-]+/, "")
    .trim();
  const endish = rest.length < 3 || /^[.?!"”)]*$/.test(rest.slice(0, 3));
  return { rel: +(m / Math.max(1, passage.length)).toFixed(3), at_end: endish };
}

function underlinePos(passage) {
  const m = passage.search(/\[\[u\]\]|<u>/);
  if (m < 0) return null;
  return +(m / Math.max(1, passage.length)).toFixed(3);
}

function lenRank(arr, i) {
  const v = arr[i];
  const longer = arr.filter((x) => x > v).length;
  const shorter = arr.filter((x) => x < v).length;
  if (longer === 0 && shorter === arr.length - 1) return "longest";
  if (shorter === 0 && longer === arr.length - 1) return "shortest";
  if (longer === 0) return "tied_longest";
  if (shorter === 0) return "tied_shortest";
  return "middle";
}

export function median(a) {
  if (!a || !a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function cv(a) {
  if (!a || a.length < 2) return null;
  const m = a.reduce((x, y) => x + y, 0) / a.length;
  if (!m) return null;
  const sd = Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
  return sd / m;
}

export const pct = per100;
