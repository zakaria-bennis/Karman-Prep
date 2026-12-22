import { readFileSync, readdirSync } from "node:fs";
import { explanationProblems } from "@/lib/explanations/check";
import { explanationView } from "@/lib/explanations/explain";
import { parseFigureSpecs } from "@/lib/figures/engine/spec";
import { sampleSpecs } from "../../figures/sample-functions";
import { sampleQuestion, sampleReview } from "@/app/dev/explanation-layouts/sample";
const dir = process.argv[2];
const want = process.argv.slice(3);
let bad = 0;
for (const f of want.length
  ? want.map((w) => `${w}.json`)
  : readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const out: string[] = [];
  try {
    const s = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
    const figures: unknown[] = [];
    if (s.extra?.figure_spec) figures.push(s.extra.figure_spec);
    for (const st of s.parts.stages ?? []) figures.push(st.figure);
    for (const g of figures) {
      const p = parseFigureSpecs(g);
      if (!p.ok) out.push(...p.errors);
      else {
        const again = parseFigureSpecs(sampleSpecs(p.specs));
        if (!again.ok) out.push(...again.errors);
      }
    }
    const q = sampleQuestion(s.skill, { ...s, plain: "" });
    out.push(...explanationProblems(q as never, s.correct, s.parts));
    if (s.choices.length && s.choices.length !== 4) out.push("needs four choices");
    if (s.choices.length)
      for (const l of ["A", "B", "C", "D"])
        if (
          l !== s.correct &&
          !(s.parts.missed ?? []).some((m: { answer: string }) => m.answer === l)
        )
          out.push(`missed: nothing for ${l}`);
    if (
      !s.choices.length &&
      !(s.parts.missed ?? []).some((m: { answer: string }) => m.answer === s.picked)
    )
      out.push("missed: nothing for the picked answer");
    if (s.picked === s.correct) out.push("picked is the right answer");
    if (/[–—]/.test(JSON.stringify({ ...s.parts, marks: [], data: [] })))
      out.push("a long dash in the explanation");
    if (/disprove|do the work/i.test(JSON.stringify(s.parts))) out.push("banned words");
    if (
      !explanationView(
        q as never,
        sampleReview({ ...s, plain: "" }, { parts: true, right: false }),
        s.skill
      )
    )
      out.push("no view");
  } catch (e) {
    out.push(String(e));
  }
  if (out.length) bad++;
  console.log(
    out.length ? `FIX ${f}\n   ${[...new Set(out)].slice(0, 12).join("\n   ")}` : `ok  ${f}`
  );
}
process.exitCode = bad ? 1 : 0;
