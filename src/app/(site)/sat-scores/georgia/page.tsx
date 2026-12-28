import { notFound } from "next/navigation";
import { waits } from "@/components/site/routes";
import { articleMeta, StateArticlePage } from "@/components/site/states/state-article-page";
import { GEORGIA } from "@/lib/marketing/search/states/georgia";

/* Drawn on every visit: an SAT date that has passed leaves the article the next day. */
export const dynamic = "force-dynamic";
export const metadata = articleMeta(GEORGIA);

export default function GeorgiaPage() {
  // held until the founder has seen the built page
  if (waits("/sat-scores/georgia")) notFound();
  return <StateArticlePage article={GEORGIA} />;
}
