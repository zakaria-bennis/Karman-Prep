// /dev/hint-looks: a made-up practice question, not yet answered, with three ways to show three hints
// (?look=under, words or side; ?n= how many are open). Production builds return 404.
import { notFound } from "next/navigation";
import HintLooks, { type Look } from "./HintLooks";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ look?: string; n?: string }> };

export default async function HintLooksPage({ searchParams }: Props) {
  if (process.env.NODE_ENV === "production") notFound();
  const { look, n } = await searchParams;
  const known: Look = look === "words" || look === "side" ? look : "under";
  return <HintLooks look={known} start={Math.max(0, Math.min(3, Number(n) || 0))} />;
}
