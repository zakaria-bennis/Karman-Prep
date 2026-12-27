// An admissions guide's page: its details for search engines, and the article.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { jsonLd, pageMeta } from "@/components/site/meta";
import { FOUNDER_PAGE } from "@/components/site/routes";
import { siteOrigin } from "@/lib/marketing/public-pages";
import { centralDay } from "@/lib/dates/test-day";
import { countryAt } from "@/lib/marketing/search/countries";
import { isGuideLang, isLang } from "@/lib/marketing/search/countries/languages";
import { guideAt, guideLanguages, guidePath } from "@/lib/marketing/search/guides";
import { sharePicture } from "@/lib/marketing/search/share";
import { FOUNDER_SHOWN } from "@/lib/marketing/tutors";
import Guide from "./Guide";
import { SpokenLanguage } from "./pieces";

type Props = { params: Promise<{ country: string }> };

export async function guideMeta({ params }: Props, lang: string): Promise<Metadata> {
  const guide = isLang(lang) && guideAt((await params).country, lang);
  if (!isLang(lang) || !guide) return {};
  const meta = pageMeta(
    guidePath(guide.slug, lang),
    guide.title,
    guide.description,
    sharePicture("guide", guide.slug, lang)
  );
  return { ...meta, alternates: { ...meta.alternates, languages: guideLanguages(guide.slug) } };
}

export async function GuideRoute({ params, lang }: Props & { lang: string }) {
  const { country: slug } = await params;
  if (!isLang(lang) || !isGuideLang(lang)) notFound();
  const guide = guideAt(slug, lang);
  const country = countryAt(slug);
  if (!guide || !country) notFound();
  const at = siteOrigin();
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    inLanguage: lang,
    headline: guide.headline,
    description: guide.description,
    datePublished: guide.updated,
    dateModified: guide.updated,
    image: `${at}${sharePicture("guide", slug, lang).url}`,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${at}${guidePath(slug, lang)}`,
      // the English guides are the ones the founder read
      ...(lang === "en" && {
        reviewedBy: {
          "@type": "Person",
          name: FOUNDER_SHOWN.name,
          jobTitle: "Founder",
          url: `${at}${FOUNDER_PAGE}`,
        },
      }),
    },
    author: { "@type": "Organization", name: "Karman Prep", url: at },
    publisher: { "@type": "Organization", name: "Karman Prep", url: at },
  };
  return (
    <SitePage kind="lit" next="guide" className={litFonts}>
      <SpokenLanguage lang={lang} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(article)} />
      <Guide guide={guide} country={country} lang={lang} today={centralDay()} />
    </SitePage>
  );
}
