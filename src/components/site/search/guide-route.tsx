// An admissions guide's page: its details for search engines, and the article.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { jsonLd, pageMeta, SHARE_PICTURE } from "@/components/site/meta";
import { siteOrigin } from "@/lib/marketing/public-pages";
import { centralDay } from "@/lib/dates/test-day";
import { countryAt } from "@/lib/marketing/search/countries";
import { guideAt, guidePath } from "@/lib/marketing/search/guides";
import Guide from "./Guide";

type Props = { params: Promise<{ country: string }> };

export async function guideMeta({ params }: Props): Promise<Metadata> {
  const guide = guideAt((await params).country);
  return guide ? pageMeta(guidePath(guide.slug), guide.title, guide.description) : {};
}

export async function GuideRoute({ params }: Props) {
  const { country: slug } = await params;
  const guide = guideAt(slug);
  const country = countryAt(slug);
  if (!guide || !country) notFound();
  const at = siteOrigin();
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.headline,
    description: guide.description,
    datePublished: country.checked,
    dateModified: country.checked,
    image: `${at}${SHARE_PICTURE.url}`,
    mainEntityOfPage: `${at}${guidePath(slug)}`,
    author: { "@type": "Organization", name: "Karman Prep", url: at },
    publisher: { "@type": "Organization", name: "Karman Prep", url: at },
  };
  return (
    <SitePage kind="lit" next="guide" className={litFonts}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(article)} />
      <Guide guide={guide} country={country} today={centralDay()} />
    </SitePage>
  );
}
