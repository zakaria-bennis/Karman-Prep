// Generation pilot (2026-12-01). Holds no question text; works on files outside the repo.
//   strip <in.jsonl> <out.jsonl>          removes keys and solutions for the second reader
//   compare <items.jsonl> <answers.jsonl> <kept.jsonl>   keeps items whose blind answer matches the key
import { readFileSync, writeFileSync } from "node:fs";
const rd = (f) =>
  readFileSync(f, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
const [cmd, ...a] = process.argv.slice(2);
const num = (s) => {
  const t = String(s).trim();
  if (/^-?\d+\/\d+$/.test(t)) {
    const [p, q] = t.split("/");
    return +p / +q;
  }
  return Number(t);
};
if (cmd === "parents") {
  // parents <dump-dir> <parents.jsonl>: adds each parent's answer format and structured table from the dump
  const words = (t) =>
    new Set(
      String(t)
        .toLowerCase()
        .match(/[a-z]{4,}/g) || []
    );
  const ov = (x, y) => {
    const A = words(x),
      B = words(y);
    let n = 0;
    for (const w of B) if (A.has(w)) n++;
    return n / Math.max(1, B.size);
  };
  const real = rd(`${a[0]}/real.jsonl`);
  const ps = rd(a[1]).map((p) => {
    const body = p.question.replace(/^(\|.*\n)+\n?/, "");
    const q = real
      .map((r) => [r, ov(`${r.question_text} ${r.passage || ""}`, body)])
      .sort((x, y) => y[1] - x[1])[0][0];
    return {
      ...p,
      question: q.figure_table_data ? body : p.question,
      answer_format: q.answer_format,
      figure_table_data: q.figure_table_data ?? null,
    };
  });
  writeFileSync(a[1], ps.map((q) => JSON.stringify(q)).join("\n") + "\n");
  console.log(
    `parents ${ps.length}: ${ps.map((p) => p.answer_format + (p.figure_table_data ? "+table" : "")).join(", ")}`
  );
} else if (cmd === "strip") {
  const out = rd(a[0]).map(({ correct_answer, solution, structure, ...q }) => {
    void correct_answer;
    void solution;
    void structure;
    return q;
  });
  writeFileSync(a[1], out.map((q) => JSON.stringify(q)).join("\n") + "\n");
  console.log(`stripped ${out.length}`);
} else if (cmd === "compare") {
  const items = rd(a[0]),
    ans = rd(a[1]),
    kept = [];
  items.forEach((q, i) => {
    const r = ans.find((x) => x.n === i + 1);
    const key = String(q.correct_answer).trim();
    const got = String(r?.answer ?? "").trim();
    const same =
      q.answer_format === "multiple_choice"
        ? got.toUpperCase() === key.toUpperCase()
        : Math.abs(num(got) - num(key)) < 0.002;
    const ok = same && !(r?.problem || "").trim();
    console.log(
      `${i + 1} parent ${q.parent} key ${key} reader ${got || "-"} ${ok ? "ok" : "DROP"}${r?.problem ? " (" + r.problem.slice(0, 60) + ")" : ""}`
    );
    if (ok) kept.push(q);
  });
  writeFileSync(a[2], kept.map((q) => JSON.stringify(q)).join("\n") + (kept.length ? "\n" : ""));
  console.log(`kept ${kept.length} of ${items.length}`);
}
