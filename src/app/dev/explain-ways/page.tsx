// /dev/explain-ways: the explanation on the real quiz screen, for the founder to judge (2026-12-23).
// ?q= one of the samples, &right=1 for a right answer, &night=0 for light. Made-up questions; it reads
// and writes nothing, and production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { SAMPLES } from "./content";
import ExplainWays from "./ExplainWays";

export const metadata: Metadata = {
  title: "Explanation (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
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
  const { q, night, right } = Params.parse(await searchParams);
  return <ExplainWays key={`${q}${right}`} of={q} night={night === "1"} right={right === "1"} />;
}
