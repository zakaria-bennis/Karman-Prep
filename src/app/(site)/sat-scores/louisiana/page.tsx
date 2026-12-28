import { notFound } from "next/navigation";
import { waits } from "@/components/site/routes";
import { articleMeta, StateArticlePage } from "@/components/site/states/state-article-page";
import { LOUISIANA } from "@/lib/marketing/search/states/louisiana";

/* Drawn on every visit: an SAT date that has passed leaves the article the next day. */
export const dynamic = "force-dynamic";
export const metadata = articleMeta(LOUISIANA);

export default function LouisianaPage() {
  // held until the founder has seen the built page
  if (waits("/sat-scores/louisiana")) notFound();
  return <StateArticlePage article={LOUISIANA} />;
}
