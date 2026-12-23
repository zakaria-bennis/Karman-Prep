// /dev/explain-ways: the explanation made of the student portal's own parts, on the real quiz screen, for the
// founder to judge (2026-12-23). ?q=reading|math &night=0 for light. Made-up questions; it reads and
// writes nothing, and production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import ExplainWays from "./ExplainWays";

export const metadata: Metadata = {
  title: "Explanation (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  q: z.enum(["reading", "math"]).catch("reading"),
  night: z.enum(["0", "1"]).catch("1"),
});

export default async function ExplainWaysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { q, night } = Params.parse(await searchParams);
  return <ExplainWays key={q} on={q} night={night === "1"} />;
}
