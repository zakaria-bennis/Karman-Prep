// /dev/glass-tints: the real quiz screen in each glass tint (src/lib/portal/glass-tints.ts), with
// made-up questions written for this page (never the bank: the repository is public). For the
// tint pictures and their contrast checks (scripts/dev/glass-tints-shots.mjs).
//   ?tint=frost|blue|rose|green|purple|teal   which glass
//   ?night=0                                  light mode (dark is the default, as in the portal)
//   ?q=graph|typed|reading                    a Math question with a graph, a typed answer, a passage
//   ?q=triangle|triangle-traced|histograms|tables    the exam figure samples (figure-questions.ts)
//   ?state=open|right|wrong                   unanswered, or answered with the explanation beside it
//   ?world=city                               the challenge question's thinner glass over its city
//   ?bg=now|settled|film|wash                 the background options for the quiz (BackgroundOption.tsx)
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { TINT_IDS } from "@/lib/portal/glass-tints";
import { BG_OPTIONS } from "./bg-options";
import GlassTintsQuiz from "./GlassTintsQuiz";
import { GLASS_QUESTION_KEYS } from "./questions";

export const metadata: Metadata = {
  title: "Glass tints (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  tint: z.enum(TINT_IDS).default("frost"),
  night: z.enum(["0", "1"]).default("1"),
  q: z.enum(GLASS_QUESTION_KEYS).default("graph"),
  state: z.enum(["open", "right", "wrong"]).default("open"),
  world: z.enum(["landscape", "city"]).default("landscape"),
  bg: z.enum(BG_OPTIONS).default("now"),
});

export default async function GlassTintsDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const { tint, night, q, state, world, bg } = p.data;
  return (
    <GlassTintsQuiz
      tint={tint}
      night={night === "1"}
      question={q}
      state={state}
      city={world === "city"}
      bg={bg}
    />
  );
}
