// /dev/explain-ways: the explanation on the real quiz screen, for the founder to judge (2026-12-23).
// ?q= one of the samples, &right=1 for a right answer, &night=0 for light, &shuffled=1 as a student sees it. Made-up questions; it reads
// and writes nothing, and production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { SAMPLES } from "./samples";
import ExplainWays from "./ExplainWays";

export const metadata: Metadata = {
  title: "Explanation (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  shuffled: z.enum(["0", "1"]).catch("0"),
  q: z.enum(SAMPLES).catch("grammar"),
  night: z.enum(["0", "1"]).catch("1"),
  right: z.enum(["0", "1"]).catch("0"),
});

export default async function ExplainWaysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { q, night, right, shuffled } = Params.parse(await searchParams);
  return (
    <ExplainWays
      key={`${q}${right}${shuffled}`}
      of={q}
      night={night === "1"}
      right={right === "1"}
      shuffled={shuffled === "1"}
    />
  );
}
