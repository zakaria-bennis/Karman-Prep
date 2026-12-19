// Pattern study (2026-11-29), Part D: blind test of a skill sheet. Test material only: written questions
// stay in the scratch folder, are never proposed for the bank and never written to the database.
//   mix:   node partd.mjs mix <dump-dir> <round-dir> <skill> [--k 5] [--seed s]
//          reads <round-dir>/written.jsonl, adds 20-k real questions of the same skill matched on level,
//          normalizes formatting, writes items.json (Q1..Q20, no ids) and key.json.
//   score: node partd.mjs score <round-dir>   reads key.json and judge.json, writes result.json.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const [cmd, ...a] = process.argv.slice(2);
const opt = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
const h = (s) => createHash("sha256").update(s).digest("hex");

function norm(t) {
  return (
    String(t ?? "")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/\s*(—|–|--+)\s*/g, "—")
      .replace(/_{3,}|(?<=\s)-{5,}(?=\s|$)/g, "______")
      .replace(/<u>|<\/u>/g, (m) => (m === "<u>" ? "[[u]]" : "[[/u]]"))
      .replace(/\[\[\/?i\]\]|<\/?i>/g, "")
      .replace(/\r/g, "")
      // single line breaks inside a paragraph are scan artifacts: join them (keep bullets, Text 1/2, blank lines)
      .replace(/([^\n])\n(?!\n|\s*[-•|]|Text [12]\b|Table:)/g, "$1 ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}
// Tables are shown the same way for real and written items (written items may carry
// figure_table_data in the bank's shape: {header_row, rows, caption, footer_note}).
const tableText = (t) =>
  !t
    ? null
    : [
        t.caption && `Table: ${t.caption}`,
        t.header_row && `| ${t.header_row.join(" | ")} |`,
        ...(t.rows || []).map((r) => `| ${r.join(" | ")} |`),
        t.footer_note,
      ]
        .filter(Boolean)
        .join("\n");
const fullText = (q) =>
  [
    q.passage_intro,
    q.passage,
    q.passage_a && `Text 1\n${q.passage_a}`,
    q.passage_b && `Text 2\n${q.passage_b}`,
    tableText(q.figure_table_data),
    q.question_text,
  ]
    .filter(Boolean)
    .join("\n\n");

if (cmd === "mix") {
  const [dumpDir, dir, skill] = a;
  const k = Number(opt("--k", 5));
  const seed = opt("--seed", dir);
  // An empty written.jsonl with --k 0 makes an all-real control mix (judge still told K are written).
  const written = readFileSync(join(dir, "written.jsonl"), "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  if (written.length !== k) throw new Error(`written has ${written.length}, expected ${k}`);
  const used = new Set();
  for (const f of a.includes("--reuse") ? [] : ["used-real.txt"])
    if (existsSync(join(dir, "..", f)))
      readFileSync(join(dir, "..", f), "utf8")
        .split("\n")
        .forEach((x) => used.add(x));
  const real = readFileSync(join(dumpDir, "real.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l))
    .filter(
      (q) =>
        q.skill72 === skill &&
        !used.has(q.id) &&
        !q.image_url &&
        !["image", "chart", "graph", "geometry"].includes(q.figure_kind)
    );
  // level match: for each written level take real ones at the same level, rest spread
  const need = 20 - k;
  const sorted = real.sort((x, y) => h(seed + x.id).localeCompare(h(seed + y.id)));
  const levels = written.map((w) => w.difficulty_level);
  const pick = [];
  // Real items include near-duplicate variants; two variants in one mix let a judge spot "the copy".
  const wset = (q) =>
    new Set(
      fullText(q)
        .toLowerCase()
        .match(/[a-z]{4,}/g) || []
    );
  const sim = (a, b) => {
    const A = wset(a);
    const B = wset(b);
    let n = 0;
    for (const w of A) if (B.has(w)) n++;
    return n / Math.max(1, Math.min(A.size, B.size));
  };
  // Sibling rounds: keep real near-copies of a parent out of the mix (the bank holds near-duplicate
  // variants of single real items; one beside a sibling of the same parent reads as "the clone").
  // With --reuse (small skills), real items shown in earlier mixes may be shown again (each judge is a
  // fresh context); this round's parents and their near-copies never are.
  // word-overlap cut for "near-copy"; Math stems share much vocabulary, so Math rounds use about 0.65
  const simMax = Number(opt("--sim", 0.5));
  // Only THIS round's parents matter: each judge is fresh and never sees earlier rounds' siblings.
  const roundDirs = [dir];
  const parents = roundDirs
    .filter((d) => existsSync(join(d, "parents.jsonl")))
    .flatMap((d) =>
      readFileSync(join(d, "parents.jsonl"), "utf8")
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l))
    )
    .map((p) => ({ question_text: p.question + " " + (p.choices || []).join(" ") }));
  const ok = (r) =>
    !pick.includes(r) &&
    pick.every((p) => sim(p, r) < simMax) &&
    parents.every((p) => sim(p, r) < simMax);
  for (let i = 0; pick.length < need && i < need * 4; i++) {
    const L = levels[i % levels.length];
    const q = sorted.find(
      (r) => ok(r) && Math.abs(r.difficulty_level - L) <= (i < need * 2 ? 0 : 1)
    );
    if (q) pick.push(q);
  }
  for (const q of sorted) if (pick.length < need && ok(q)) pick.push(q);
  const items = [
    ...written.map((w) => ({
      src: "written",
      text: norm(fullText(w)),
      choices: w.choices.map((c) => `${c.letter}) ${norm(c.text)}`),
      correct: w.correct_answer,
      level: w.difficulty_level,
    })),
    ...pick.map((q) => ({
      src: "real",
      id: q.id,
      text: norm(fullText(q)),
      choices: q.choices.map((c) => `${c.letter}) ${norm(c.text)}`),
      correct: q.correct_answer,
      level: q.difficulty_level,
    })),
  ].sort((x, y) => h(seed + x.text).localeCompare(h(seed + y.text)));
  const out = items.map((it, i) => ({
    label: `Q${i + 1}`,
    question: it.text,
    choices: it.choices,
  }));
  writeFileSync(join(dir, "items.json"), JSON.stringify(out, null, 1));
  writeFileSync(
    join(dir, "key.json"),
    JSON.stringify(
      items.map((it, i) => ({
        label: `Q${i + 1}`,
        src: it.src,
        id: it.id,
        level: it.level,
        correct: it.correct,
      })),
      null,
      1
    )
  );
  const usedFile = join(dir, "..", "used-real.txt");
  const before = existsSync(usedFile) ? readFileSync(usedFile, "utf8").split("\n") : [];
  writeFileSync(
    usedFile,
    [...new Set([...before, ...used, ...pick.map((q) => q.id)])].filter(Boolean).join("\n")
  );
  console.log(`items 20 (${k} written, ${pick.length} real; levels written ${levels.join(",")})`);
} else if (cmd === "models") {
  // models: node partd.mjs models <dump-dir> <round-dir> <skill> --levels 2,3,4,5,6 [--per 2] [--seed s]
  // picks real items of the same level as each planned written item, for the writer to match in clue
  // density and distractor unevenness (structure only). They are added to used-real.txt so the mix
  // never shows the judge a model.
  const [dumpDir, dir, skill] = a;
  const per = Number(opt("--per", 2));
  const levels = String(opt("--levels", "")).split(",").filter(Boolean).map(Number);
  const seed = opt("--seed", dir) + ":models";
  const usedFile = join(dir, "..", "used-real.txt");
  const used = new Set(existsSync(usedFile) ? readFileSync(usedFile, "utf8").split("\n") : []);
  // --reuse (small skills): items shown in earlier mixes may become parents; earlier parents and their
  // near-copies are still excluded below by text.
  if (a.includes("--reuse")) used.clear();
  const real = readFileSync(join(dumpDir, "real.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l))
    .filter(
      (q) =>
        q.skill72 === skill &&
        !used.has(q.id) &&
        !q.image_url &&
        !["image", "chart", "graph", "geometry"].includes(q.figure_kind)
    )
    .sort((x, y) => h(seed + x.id).localeCompare(h(seed + y.id)));
  const pick = [];
  // Never two near-copies in one pick (they make two written items share one template), and never a
  // near-copy of an earlier round's parent. Word overlap as in mix; Math uses about 0.65.
  const simMax = Number(opt("--sim", 0.5));
  const words = (q) =>
    new Set(
      (fullText(q) + " " + (q.choices || []).map((c) => c.text).join(" "))
        .toLowerCase()
        .match(/[a-z]{4,}/g) || []
    );
  const ov = (A, B) => {
    let n = 0;
    for (const w of A) if (B.has(w)) n++;
    return n / Math.max(1, Math.min(A.size, B.size));
  };
  const prior = readdirSync(join(dir, ".."))
    .map((d) => join(dir, "..", d, "parents.jsonl"))
    .filter((f) => existsSync(f) && !f.startsWith(dir))
    .flatMap((f) =>
      readFileSync(f, "utf8")
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l))
    )
    .map(
      (p) =>
        new Set(
          (p.question + " " + (p.choices || []).join(" ")).toLowerCase().match(/[a-z]{4,}/g) || []
        )
    );
  const fresh = (r) => {
    const W = words(r);
    return pick.every((p) => ov(words(p), W) < simMax) && prior.every((P) => ov(P, W) < simMax);
  };
  for (const L of levels)
    for (let i = 0; i < per; i++) {
      const q =
        real.find((r) => !pick.includes(r) && fresh(r) && r.difficulty_level === L) ||
        real.find((r) => !pick.includes(r) && fresh(r) && Math.abs(r.difficulty_level - L) <= 1);
      if (q) pick.push(q);
    }
  writeFileSync(
    join(dir, "models.jsonl"),
    pick
      .map((q) =>
        JSON.stringify({
          level: q.difficulty_level,
          question: norm(fullText(q)),
          choices: q.choices.map((c) => `${c.letter}) ${norm(c.text)}`),
          correct: q.correct_answer,
          ...(q.explanation ? { explanation: q.explanation } : {}),
        })
      )
      .join("\n") + "\n"
  );
  const before = existsSync(usedFile) ? readFileSync(usedFile, "utf8").split("\n") : [];
  writeFileSync(
    usedFile,
    [...new Set([...before, ...pick.map((q) => q.id)])].filter(Boolean).join("\n")
  );
  console.log(`models ${pick.length} (levels ${pick.map((q) => q.difficulty_level).join(",")})`);
} else if (cmd === "score") {
  const [dir] = a;
  const key = JSON.parse(readFileSync(join(dir, "key.json"), "utf8"));
  const judge = JSON.parse(readFileSync(join(dir, "judge.json"), "utf8"));
  const written = new Set(key.filter((x) => x.src === "written").map((x) => x.label));
  const k = written.size;
  const N = key.length; // usually 20; small skills can give fewer real items
  const picks = judge.picks.map((p) => p.label);
  const hits = picks.filter((p) => written.has(p)).length;
  // hypergeometric: N items, K=k written, n=k picks; P(X >= hits)
  const C = (n, r) =>
    r < 0 || r > n ? 0 : [...Array(r)].reduce((acc, _, i) => (acc * (n - i)) / (i + 1), 1);
  const pAtLeast = [...Array(k + 1).keys()]
    .filter((x) => x >= hits)
    .reduce((s, x) => s + (C(k, x) * C(N - k, k - x)) / C(N, k), 0);
  // rank-based: mean rank of written items in judge.ranking (chance = (N + 1) / 2)
  const ranks = (judge.ranking || []).map((l, i) => [l, i + 1]);
  const rmap = new Map(ranks);
  const meanRank = k
    ? [...written].reduce((s, l) => s + (rmap.get(l) || (N + 1) / 2), 0) / k
    : null;
  const res = {
    k,
    hits,
    expected_by_chance: +((k * k) / N).toFixed(2),
    p_at_least_this_many_by_chance: +pAtLeast.toFixed(3),
    chance_level: hits <= Math.ceil((k * k) / N) + 1 && pAtLeast > 0.05,
    mean_rank_of_written: meanRank == null ? null : +meanRank.toFixed(1),
    chance_mean_rank: (N + 1) / 2,
    picks: judge.picks.map((p) => ({ ...p, was: written.has(p.label) ? "written" : "real" })),
    general_tells: judge.general_tells,
  };
  writeFileSync(join(dir, "result.json"), JSON.stringify(res, null, 1));
  console.log(
    `hits ${hits}/${k} (chance ${res.expected_by_chance}; P(>= by chance) ${res.p_at_least_this_many_by_chance}); mean rank of written ${res.mean_rank_of_written} (chance ${res.chance_mean_rank}); chance-level: ${res.chance_level}`
  );
}
