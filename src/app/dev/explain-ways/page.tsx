// /dev/explain-ways: three ways an explanation could work, on the real quiz screen, for the founder to
// pick from (2026-12-23). ?way=1|2|3 &q=reading|math &night=0 for light. Made-up questions; it reads and
// writes nothing, and production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import ExplainWays from "./ExplainWays";

export const metadata: Metadata = {
  title: "Three explanations (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  way: z.enum(["1", "2", "3"]).catch("1"),
  q: z.enum(["reading", "math"]).catch("reading"),
  night: z.enum(["0", "1"]).catch("1"),
});

export default async function ExplainWaysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { way, q, night } = Params.parse(await searchParams);
  return (
    <ExplainWays key={`${way}-${q}`} way={Number(way) as 1 | 2 | 3} on={q} night={night === "1"} />
  );
}
