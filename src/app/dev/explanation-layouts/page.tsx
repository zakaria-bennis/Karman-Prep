// /dev/explanation-layouts: every way an explanation is drawn, on made-up questions, in the real quiz
// screen and in the Mistake Log's question view. It reads and writes nothing.
//   ?sample=word|meaning|...        which question (samples.ts)
//   ?skill=rw-main-idea|...         one of the 72 skills instead: its own question (skills/<id>.json)
//   ?view=quiz|log                  the quiz, or the Mistake Log
//   ?parts=0                        the same explanation as plain text, as the bank holds it today
//   ?right=1                        answered right (missed is the default)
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
import { SKILLS72 } from "@/lib/skills/ids72";

export const metadata: Metadata = {
  title: "Explanation layouts (dev)",
  robots: { index: false, follow: false },
};

const flag = (on: "0" | "1") => z.enum(["0", "1"]).default(on);
const Params = z.object({
  sample: z.enum(SAMPLE_KEYS).default("word"),
  skill: z.enum(SKILLS72.map((s) => s.id)).optional(),
  view: z.enum(["quiz", "log"]).default("quiz"),
  parts: flag("1"),
  right: flag("0"),
  ask: z.enum(["0", "1", "limit", "error"]).default("1"),
  night: flag("1"),
  bar: flag("1"),
});

export default async function ExplanationLayoutsDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const { sample, skill, view, parts, right, ask, night, bar } = p.data;
  const given = skill
    ? ((await import(`./skills/${skill}.json`)).default as unknown as LayoutSample)
    : undefined;
  return (
    <ExplanationLayouts
      sample={sample}
      given={given}
      view={view}
      parts={parts === "1"}
      right={right === "1"}
      ask={ask}
      night={night === "1"}
      bar={bar === "1"}
    />
  );
}
