import { notFound } from "next/navigation";
import { waits } from "@/components/site/routes";
import { articleMeta, StateArticlePage } from "@/components/site/states/state-article-page";
import { FLORIDA } from "@/lib/marketing/search/states/florida";

/* Drawn on every visit: an SAT date that has passed leaves the article the next day. */
export const dynamic = "force-dynamic";
export const metadata = articleMeta(FLORIDA);

export default function FloridaPage() {
  // for when it has to be held again (HELD_PAGES)
  if (waits("/sat-scores/florida")) notFound();
  return <StateArticlePage article={FLORIDA} />;
}
