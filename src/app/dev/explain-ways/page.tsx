// /dev/explain-ways: the explanation on the real quiz screen, for the founder to judge (2026-12-23).
// ?q= one of the samples, &right=1 for a right answer, &night=0 for light, &shuffled=1 as a student sees it.
// ?batch= a folder of written explanations on this computer instead (batch.ts), one after another (&at=3 opens the third).
// It writes nothing, and production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { batchNames, batchSamples } from "./batch";
import { AGAIN, GUIDES, SAMPLES } from "./samples";
import ExplainWays from "./ExplainWays";

export const metadata: Metadata = {
  title: "Explanation (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  shuffled: z.enum(["0", "1"]).catch("0"),
  q: z.enum(SAMPLES).catch("grammar"),
  batch: z.string().optional().catch(undefined),
  at: z.coerce.number().int().min(1).catch(1),
  night: z.enum(["0", "1"]).catch("1"),
  right: z.enum(["0", "1"]).catch("0"),
});

export default async function ExplainWaysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { q, batch, at, night, right, shuffled } = Params.parse(await searchParams);
  const written = batch ? batchSamples(batch) : [];
  if (batch && !written.length) notFound();
  return (
    <ExplainWays
      key={`${batch ?? q}${at}${right}${shuffled}`}
      of={batch ?? q}
      batches={batchNames()}
      samples={batch ? written : [GUIDES[q], AGAIN[q]].filter(Boolean)}
      answered={!!batch}
      first={Math.min(at, written.length || 1) - 1}
      night={night === "1"}
      right={right === "1"}
      shuffled={shuffled === "1"}
    />
  );
}
