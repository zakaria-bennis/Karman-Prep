// Pattern study (2026-11-29): tests the script-checkable outside claims (outside/claims.json) against the
// real bank and writes outside/tested.json and outside/TESTED.md (held / partly / did not hold, with numbers).
// Usage: node test-outside.mjs <dump-dir>
import { readFileSync, writeFileSync } from "node:fs";
import { dataPath } from "./data-dir.mjs";
import { join } from "node:path";
import { features } from "./features.mjs";

const dump = process.argv[2];
const claims = JSON.parse(readFileSync(dataPath("outside", "claims.json"), "utf8")).claims;
const ts = readFileSync(new URL("../../../src/lib/skills/ids72.ts", import.meta.url), "utf8");
const DOM = new Map(
  [...ts.matchAll(/id: "([^"]+)",\s*section: "[^"]+",\s*domain: "([^"]+)"/g)].map((m) => [
    m[1],
    m[2],
  ])
);
const Q = readFileSync(join(dump, "real.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l))
  .map((q) => ({ q, f: features(q), dom: DOM.get(q.skill72) }));
const RW = Q.filter((x) => x.f.section === "reading");
const M = Q.filter((x) => x.f.section === "math");
const pc = (a, b) => `${a}/${b} (${Math.round((100 * a) / Math.max(1, b))}%)`;
const share = (list, fn) => list.filter(fn).length;
const sk = (ids) => RW.filter((x) => ids.includes(x.q.skill72));
const WIC = ["rw-precise-word-choice", "rw-advanced-vocabulary", "rw-meaning-in-context"];
const TRANS = [
  "rw-transitions-contrast",
  "rw-transitions-adding-on",
  "rw-transitions-cause-and-sequence",
];
const NOTES = [
  "rw-notes-presenting-a-study",
  "rw-notes-writing-for-a-goal",
  "rw-notes-similarities-and-differences",
];
const ABS = /\b(always|never|all|none|must|only|exclusively|entirely|every|completely|solely)\b/i;
const verdict = (ok, part) => (ok ? "held" : part ? "partly" : "did not hold");
const perText = (x) =>
  [x.q.passage_a, x.q.passage_b].filter(Boolean).map((t) => (t.match(/\S+/g) || []).length);

const T = {
  o2: () => {
    const n = share(RW, (x) => x.f.passage_words >= 25 && x.f.passage_words <= 150);
    return [
      n / RW.length >= 0.9,
      n / RW.length >= 0.75,
      `RW passages 25-150 words: ${pc(n, RW.length)}; under 25: ${share(RW, (x) => x.f.passage_words < 25)}, over 150: ${share(RW, (x) => x.f.passage_words > 150)} (short ones are mostly conventions sentences)`,
    ];
  },
  o3: () => {
    const p = RW.filter((x) => x.q.passage_a);
    const each = p.flatMap(perText);
    const ok = each.filter((w) => w >= 25 && w <= 150).length;
    return [
      ok === each.length,
      ok / each.length > 0.8,
      `paired texts stored separately: ${p.length}; each text 25-150 words: ${pc(ok, each.length)}; combined length of pairs median ${p.map((x) => x.f.passage_words).sort((a, b) => a - b)[Math.floor(p.length / 2)]}`,
    ];
  },
  o4: () => {
    const n = share(RW, (x) => x.f.choice_count === 4);
    return [n === RW.length, false, `RW with 4 choices: ${pc(n, RW.length)}`];
  },
  o5: () => dom("Craft and Structure", 0.28),
  o6: () => dom("Information and Ideas", 0.26),
  o7: () => dom("Standard English Conventions", 0.26),
  o8: () => dom("Expression of Ideas", 0.2),
  o11: () => skillShare(WIC, 0.19),
  o13: () => skillShare(TRANS, 0.1),
  o15: () => skillShare(["rw-comparing-two-texts", "rw-responding-across-texts"], 0.02),
  o20: () => {
    const g = RW.filter((x) => x.f.figure !== "none");
    const q = share(g, (x) => ["rw-reading-tables", "rw-reading-graphs"].includes(x.q.skill72));
    return [
      q / g.length >= 0.8,
      q / g.length >= 0.5,
      `RW with a figure: ${g.length}; in the two quantitative-evidence skills: ${pc(q, g.length)}; others: ${[...new Set(g.filter((x) => !["rw-reading-tables", "rw-reading-graphs"].includes(x.q.skill72)).map((x) => x.q.skill72))].join(", ")}`,
    ];
  },
  o23: () => {
    const s = sk(["rw-completing-an-argument", "rw-inferring-from-findings"]);
    const b = share(s, (x) => x.f.blanks === 1);
    const e = share(s, (x) => x.f.blank_pos?.at_end);
    const st = share(s, (x) => /most logically completes the text/.test(x.f.stem_template));
    return [
      b / s.length > 0.9 && st / s.length > 0.9,
      b / s.length > 0.6,
      `inference skills: blank ${pc(b, s.length)}, blank detected at end ${pc(e, s.length)}, stem 'most logically completes the text' ${pc(st, s.length)}`,
    ];
  },
  o24: () => {
    const s = sk(WIC);
    const a = share(s, (x) =>
      /most logical and precise word or phrase|most nearly mean/.test(x.f.stem_template)
    );
    return [
      a / s.length > 0.9,
      a / s.length > 0.7,
      `words-in-context skills using one of the two stems: ${pc(a, s.length)}`,
    ];
  },
  o25: () => {
    const s = sk(WIC);
    const a = share(s, (x) => /most logical and precise word or phrase/.test(x.f.stem_template));
    const b = share(s, (x) => x.f.blanks === 1);
    return [
      a / s.length > 0.7,
      a / s.length > 0.5,
      `WIC stem 'most logical and precise word or phrase': ${pc(a, s.length)}; with a blank: ${pc(b, s.length)}`,
    ];
  },
  o31: () => {
    const s = sk(TRANS);
    const a = share(
      s,
      (x) =>
        x.f.stem_template === "Which choice completes the text with the most logical transition?"
    );
    return [
      a / s.length > 0.95,
      a / s.length > 0.8,
      `transition stems exactly that sentence: ${pc(a, s.length)}`,
    ];
  },
  o32: () => {
    const s = sk(TRANS);
    const a = share(s, (x) => x.f.passage_sentences >= 2 && x.f.passage_sentences <= 3);
    const st = share(s, (x) => x.f.blank_pos && !x.f.blank_pos.at_end && x.f.blank_pos.rel > 0.2);
    return [
      a / s.length > 0.7 && st / s.length > 0.7,
      a / s.length > 0.5,
      `transitions: 2-3 sentences ${pc(a, s.length)} (median ${med(s.map((x) => x.f.passage_sentences))}); blank inside a later sentence (not first fifth, not at end) ${pc(st, s.length)}`,
    ];
  },
  o33: () => {
    const s = sk(TRANS);
    const a = share(s, (x) => Math.max(...x.f.choice_words) <= 3);
    return [
      a / s.length > 0.95,
      a / s.length > 0.8,
      `transitions with every choice 1-3 words: ${pc(a, s.length)}`,
    ];
  },
  o37: () => {
    const s = sk(NOTES);
    const a = share(
      s,
      (x) => (x.f.notes_format && x.f.bullets > 0) || /notes/.test(x.f.stem_template)
    );
    return [
      a / s.length > 0.9,
      a / s.length > 0.7,
      `notes skills with bulleted notes and a notes stem: ${pc(a, s.length)}`,
    ];
  },
  o44: () => {
    const s = sk(["rw-text-structure", "rw-main-purpose", "rw-function-of-a-sentence"]);
    const a = share(s, (x) => /structure|purpose|function/.test(x.f.stem_template));
    return [
      a / s.length > 0.9,
      a / s.length > 0.7,
      `structure/purpose skills with structure, purpose or function stems: ${pc(a, s.length)}`,
    ];
  },
  o45: () => {
    const s = sk(["rw-comparing-two-texts", "rw-responding-across-texts"]);
    const p = share(s, (x) => x.f.paired);
    const r = share(s, (x) => /respond/.test(x.f.stem_template));
    return [
      p / s.length > 0.9,
      p / s.length > 0.7,
      `cross-text skills with two texts: ${pc(p, s.length)}; stem asks how one author would respond: ${pc(r, s.length)}`,
    ];
  },
  o48: () => {
    const s = RW.filter((x) => x.f.choice_count === 4 && x.f.choice_words_mean >= 5);
    let cAbs = 0,
      wAbs = 0,
      wN = 0;
    for (const x of s)
      for (const c of x.q.choices) {
        const has = ABS.test(c.text || "");
        if (c.letter === x.q.correct_answer) cAbs += has;
        else {
          wAbs += has;
          wN++;
        }
      }
    const rc = cAbs / s.length,
      rw = wAbs / wN;
    return [
      rw > rc * 1.5,
      rw > rc,
      `RW choices of 5+ words: absolute word in correct choices ${pc(cAbs, s.length)}, in wrong choices ${pc(wAbs, wN)}`,
    ];
  },
  o49: () => {
    const s = RW.filter((x) => x.f.correct_overlap != null && x.f.choice_words_mean >= 5);
    const hi = share(s, (x) => x.f.wrong_overlap_mean > x.f.correct_overlap);
    return [
      hi / s.length > 0.6,
      hi / s.length > 0.45,
      `long-choice RW questions where wrong choices reuse more passage words than the correct one (on average): ${pc(hi, s.length)}; median correct ${med(s.map((x) => x.f.correct_overlap))} vs wrong ${med(s.map((x) => x.f.wrong_overlap_mean))}`,
    ];
  },
  o51: () => {
    const s = RW.filter((x) => x.f.choice_len_ratio != null);
    const a = share(s, (x) => x.f.choice_len_ratio <= 2);
    return [
      a / s.length > 0.8,
      a / s.length > 0.6,
      `RW questions whose longest choice is at most twice the shortest: ${pc(a, s.length)}`,
    ];
  },
  o54: () => mdom("Algebra", 0.35),
  o55: () => mdom("Advanced Math", 0.35),
  o56: () => mdom("Problem-Solving and Data Analysis", 0.15),
  o57: () => mdom("Geometry and Trigonometry", 0.15),
  o63: () => {
    const a = share(M, (x) => x.f.spr);
    return [
      Math.abs(a / M.length - 0.25) < 0.04,
      Math.abs(a / M.length - 0.25) < 0.08,
      `Math student-produced response: ${pc(a, M.length)}`,
    ];
  },
  o64: () => {
    const mc = M.filter((x) => !x.f.spr);
    const a = share(mc, (x) => x.f.choice_count === 4);
    return [a === mc.length, false, `Math multiple choice with 4 choices: ${pc(a, mc.length)}`];
  },
  o65: () => {
    const s = M.filter((x) => x.f.spr);
    const a = share(
      s,
      (x) =>
        String(x.q.correct_answer)
          .replace(/\$|\\\(|\\\)/g, "")
          .split(/[,;]| or /)[0]
          .trim()
          .replace(/^[-−]/, "").length <= 5
    );
    const neg = share(s, (x) => /^[-−]/.test(String(x.q.correct_answer).trim()));
    return [
      a / s.length > 0.97,
      a / s.length > 0.9,
      `typed answers within 5 characters (6 with minus): ${pc(a, s.length)}; negative typed answers: ${pc(neg, s.length)}`,
    ];
  },
  o68: () => {
    const s = M.filter((x) => x.f.math.word_problem);
    const a = share(s, (x) => x.f.stem_words < 50);
    return [
      a / s.length > 0.8,
      a / s.length > 0.6,
      `Math word problems (25+ prose words) under 50 words: ${pc(a, s.length)}; median ${med(s.map((x) => x.f.stem_words))}`,
    ];
  },
  o69: () => {
    const a = share(M, (x) => x.f.figure !== "none");
    return [
      a > 0,
      false,
      `Math with a stored figure: ${pc(a, M.length)} (more have an image not stored as data)`,
    ];
  },
  o81: () => {
    const a = share(RW, (x) => x.q.choices.some((c) => /^no change$/i.test((c.text || "").trim())));
    return [a === 0, a < 10, `RW questions with a NO CHANGE choice: ${a}`];
  },
  o82: () => {
    const bySkill = {};
    for (const x of RW) (bySkill[x.q.skill72] ??= []).push(x.f.stem_template);
    let top = 0;
    for (const l of Object.values(bySkill)) {
      const c = {};
      l.forEach((t) => (c[t] = (c[t] || 0) + 1));
      top += Math.max(...Object.values(c));
    }
    return [
      top / RW.length > 0.7,
      top / RW.length > 0.5,
      `RW questions using their skill's single most common stem: ${pc(top, RW.length)}`,
    ];
  },
};
function med(a) {
  const s = a.filter((v) => v != null).sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
}
function dom(d, t) {
  const a = share(RW, (x) => x.dom === d);
  return [
    Math.abs(a / RW.length - t) < 0.03,
    Math.abs(a / RW.length - t) < 0.07,
    `bank share ${pc(a, RW.length)} (bank mix, not one test form; claimed ${t * 100}%)`,
  ];
}
function mdom(d, t) {
  const a = share(M, (x) => x.dom === d);
  return [
    Math.abs(a / M.length - t) < 0.04,
    Math.abs(a / M.length - t) < 0.08,
    `bank share ${pc(a, M.length)} (claimed ${t * 100}%)`,
  ];
}
function skillShare(ids, t) {
  const a = share(RW, (x) => ids.includes(x.q.skill72));
  return [
    Math.abs(a / RW.length - t) < 0.03,
    Math.abs(a / RW.length - t) < 0.06,
    `bank share ${pc(a, RW.length)} (claimed about ${t * 100}%)`,
  ];
}

const out = claims.map((c) => {
  if (!T[c.id])
    return {
      ...c,
      result:
        c.testable_by === "script"
          ? "not tested by script (needs a reader)"
          : c.testable_by === "reader"
            ? "for readers"
            : "not testable",
    };
  const [ok, part, evidence] = T[c.id]();
  return { ...c, result: verdict(ok, part), evidence };
});
writeFileSync(dataPath("outside", "tested.json"), JSON.stringify(out, null, 1));
let md = `# Outside claims tested against the bank\n\nMade by \`test-outside.mjs\` on all ${Q.length} real questions. Claims are in our own words; sources are the URLs. Only "held" claims may enter a sheet, labeled "outside".\n\n| Id | Claim | Source | Result | Bank evidence |\n|---|---|---|---|---|\n`;
for (const c of out)
  md += `| ${c.id} | ${c.claim.replace(/\|/g, "/")} | ${c.source_url} | ${c.result} | ${(c.evidence || "").replace(/\|/g, "/")} |\n`;
writeFileSync(dataPath("outside", "TESTED.md"), md);
const tally = {};
out.forEach((c) => (tally[c.result] = (tally[c.result] || 0) + 1));
console.log(tally);
for (const c of out.filter((c) => c.evidence))
  console.log(c.id, c.result, "|", c.evidence.slice(0, 200));
