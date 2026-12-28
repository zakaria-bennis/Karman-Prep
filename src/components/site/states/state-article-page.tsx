// A state article's page: its details for search engines, the picture behind it, and the article.
import type { Metadata } from "next";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { jsonLd, pageMeta } from "@/components/site/meta";
import { siteOrigin } from "@/lib/marketing/public-pages";
import { statePath } from "@/lib/marketing/search/states";
import type { StateArticle as Article } from "@/lib/marketing/search/states/article";
import { sharePicture } from "@/lib/marketing/search/share";
import StateArticle from "./StateArticle";
import StateBackdrop from "./StateBackdrop";

export const articleMeta = (a: Article): Metadata =>
  pageMeta(statePath(a.slug), a.title, a.description, sharePicture("state", a.slug, "en"));

export function StateArticlePage({ article: a }: { article: Article }) {
  const at = siteOrigin();
  const publisher = { "@type": "Organization", name: "Karman Prep", url: at };
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    inLanguage: "en",
    headline: a.headline,
    description: a.description,
    datePublished: a.written,
    dateModified: a.updated,
    image: `${at}${sharePicture("state", a.slug, "en").url}`,
    mainEntityOfPage: `${at}${statePath(a.slug)}`,
    author: publisher,
    publisher,
  };
  return (
    <SitePage kind="lit" next="state" className={litFonts} world={<StateBackdrop state={a.slug} />}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />
      <StateArticle article={a} now={Date.now()} />
    </SitePage>
  );
}
