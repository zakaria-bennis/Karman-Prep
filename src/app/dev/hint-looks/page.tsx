// /dev/hint-looks: a made-up practice question, not yet answered, with three hints under its answers and
// two ways to highlight the words they are about (?mark=glow or line; ?q=word or math; ?n= how many are open).
// Production builds return 404.
import { notFound } from "next/navigation";
import HintLooks from "./HintLooks";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ mark?: string; q?: string; n?: string }> };

export default async function HintLooksPage({ searchParams }: Props) {
  if (process.env.NODE_ENV === "production") notFound();
  const { mark, q, n } = await searchParams;
  return (
    <HintLooks
      mark={mark === "line" ? "line" : "glow"}
      sample={q === "math" ? "math" : "word"}
      start={Math.max(0, Math.min(3, Number(n) || 0))}
    />
  );
}
