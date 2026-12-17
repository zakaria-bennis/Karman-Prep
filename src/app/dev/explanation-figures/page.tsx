// /dev/explanation-figures: three made-up explanations that each carry a figure (a table, a graph,
// a geometry figure), in the real quiz screen and in the Mistake Log's question view, so the
// feature can be judged without touching the bank. It reads and writes nothing.
//   ?sample=table|graph|geometry   which explanation
//   ?view=quiz|log                 the quiz's explanation pane, or the Mistake Log
//   ?night=0                       light mode (dark is the default, as in the portal)
//   ?figure=0                      the same explanation without its figure, to compare
//   ?bar=0                         hide the switches (for pictures)
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import ExplanationSamples from "./ExplanationSamples";
import { SAMPLE_KEYS } from "./samples";

export const metadata: Metadata = {
  title: "Explanation figures (dev)",
  robots: { index: false, follow: false },
};

const flag = z.enum(["0", "1"]).default("1");
const Params = z.object({
  sample: z.enum(SAMPLE_KEYS).default("table"),
  view: z.enum(["quiz", "log"]).default("quiz"),
  night: flag,
  figure: flag,
  bar: flag,
});

export default async function ExplanationFiguresDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const { sample, view, night, figure, bar } = p.data;
  return (
    <ExplanationSamples
      sample={sample}
      view={view}
      night={night === "1"}
      withFigure={figure === "1"}
      bar={bar === "1"}
    />
  );
}
