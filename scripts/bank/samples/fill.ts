/*
 * The made-up samples, one for each of the 72 skills, made ready for a screen: every graph's points worked
 * out (scripts/figures/sample-functions.ts) and the plain text written from the parts.
 *   npx tsx scripts/bank/samples/fill.ts <folder of samples> <out.json, or a folder for one file a skill>
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { LayoutSample } from "@/app/dev/explanation-layouts/sample";
import { sampleQuestion } from "@/app/dev/explanation-layouts/sample";
import { structuredExplanation } from "@/lib/explanations/schema";
import { explanationText } from "@/lib/explanations/to-text";
import { parseFigureSpecs } from "@/lib/figures/engine/spec";
import { SKILLS72 } from "@/lib/skills/ids72";
import { sampleSpecs } from "../../figures/sample-functions";

const [dir, to] = process.argv.slice(2);
const filled = (figure: unknown) => {
  const specs = parseFigureSpecs(figure);
  if (!specs.ok) throw new Error(specs.errors.join("; "));
  // three decimals draw the same line at any size a screen has, in a third of the bytes
  const out = JSON.parse(
    JSON.stringify(sampleSpecs(specs.specs), (_, v) =>
      typeof v === "number" ? Math.round(v * 1000) / 1000 : v
    )
  ) as typeof specs.specs;
  return Array.isArray(figure) ? out : out[0];
};
const all = SKILLS72.flatMap(({ id, name }) => {
  const file = `${dir}/${id}.json`;
  if (!existsSync(file)) return [];
  const s = JSON.parse(readFileSync(file, "utf8")) as LayoutSample;
  if (s.extra?.figure_spec)
    s.extra = { ...s.extra, figure_spec: filled(s.extra.figure_spec) as never };
  const parts = structuredExplanation.parse(s.parts);
  parts.stages = parts.stages.map((x) => ({ ...x, figure: filled(x.figure) as never }));
  const plain = explanationText(parts, sampleQuestion(id, { ...s, plain: "" }), s.correct);
  return [{ ...s, skill: id, name, parts, plain }];
});
if (to.endsWith(".json")) writeFileSync(to, JSON.stringify(all));
else for (const s of all) writeFileSync(`${to}/${s.skill}.json`, `${JSON.stringify(s)}\n`);
console.log(`${all.length} samples`);
