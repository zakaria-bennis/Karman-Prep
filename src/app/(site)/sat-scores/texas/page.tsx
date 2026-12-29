import { notFound } from "next/navigation";
import { waits } from "@/components/site/routes";
import { articleMeta, StateArticlePage } from "@/components/site/states/state-article-page";
import { TEXAS } from "@/lib/marketing/search/states/texas";

/* Drawn on every visit: an SAT date that has passed leaves the article the next day. */
export const dynamic = "force-dynamic";
export const metadata = articleMeta(TEXAS);

export default function TexasPage() {
  // for when it has to be held again (HELD_PAGES)
  if (waits("/sat-scores/texas")) notFound();
  return <StateArticlePage article={TEXAS} />;
}
