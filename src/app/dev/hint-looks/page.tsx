// /dev/hint-looks: a made-up practice question, not yet answered, with three hints under its answers: a cord
// lights the button's bulb and the light runs to the hint (?q=word or math; ?n= how many are open).
// Production builds return 404.
import { notFound } from "next/navigation";
import HintLooks from "./HintLooks";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string; n?: string }> };

export default async function HintLooksPage({ searchParams }: Props) {
  if (process.env.NODE_ENV === "production") notFound();
  const { q, n } = await searchParams;
  return (
    <HintLooks
      sample={q === "math" ? "math" : "word"}
      start={Math.max(0, Math.min(3, Number(n) || 0))}
    />
  );
}
