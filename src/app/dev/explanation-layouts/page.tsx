// /dev/explanation-layouts: every way an explanation is drawn, on made-up questions, in the real quiz
// screen and in the Mistake Log's question view. It reads and writes nothing.
//   ?sample=word|meaning|...        which question (samples.ts)
//   ?skill=rw-main-idea|...         one of the 72 skills instead: its own question (skills/<id>.json)
//   ?guide=grammar|notes|...        one of the approved explanations (../explain-ways/samples.ts) instead
//   ?view=quiz|log|report           the quiz, the Mistake Log, or an exam's report
//   ?parts=0                        the same explanation as plain text, as the bank holds it today
//   ?right=1                        answered right (missed is the default)
//   ?twice=1                        the second miss on the same idea: the tutor speaks first
//   ?told=1                         what a person decided about an answer this student doubted
//   ?ask=1|limit|error|0            the ask bar, answered by this page itself, or not there
//   ?night=0                        light mode (dark is the default, as in the portal)
//   ?bar=0                          hide the switches (for pictures)
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import ExplanationLayouts from "./ExplanationLayouts";
import type { LayoutSample } from "./sample";
import { SAMPLE_KEYS } from "./samples";
import { GUIDES, SAMPLES as GUIDE_SAMPLES } from "../explain-ways/samples";
import { SKILLS72 } from "@/lib/skills/ids72";

export const metadata: Metadata = {
  title: "Explanation layouts (dev)",
  robots: { index: false, follow: false },
};

const flag = (on: "0" | "1") => z.enum(["0", "1"]).default(on);
const Params = z.object({
  sample: z.enum(SAMPLE_KEYS).default("word"),
  skill: z.enum(SKILLS72.map((s) => s.id)).optional(),
  guide: z.enum(GUIDE_SAMPLES).optional(),
  view: z.enum(["quiz", "log", "report"]).default("quiz"),
  parts: flag("1"),
  right: flag("0"),
  twice: flag("0"),
  told: flag("0"),
  ask: z.enum(["0", "1", "limit", "error"]).default("1"),
  night: flag("1"),
  bar: flag("1"),
});

/** An approved explanation, as this page's samples are written. */
function layoutOf(key: string): LayoutSample {
  const { guide, ...s } = GUIDES[key];
  return { ...s, plain: "", parts: guide as { v: 2 } };
}

export default async function ExplanationLayoutsDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const { sample, skill, guide, view, parts, right, twice, told, ask, night, bar } = p.data;
  const given = skill
    ? ((await import(`./skills/${skill}.json`)).default as unknown as LayoutSample)
    : guide
      ? layoutOf(guide)
      : undefined;
  return (
    <ExplanationLayouts
      sample={sample}
      given={given}
      view={view}
      parts={parts === "1"}
      right={right === "1"}
      twice={twice === "1"}
      told={told === "1"}
      ask={ask}
      night={night === "1"}
      bar={bar === "1"}
    />
  );
}
