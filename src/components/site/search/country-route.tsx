// What the English and the French country routes share: the page's details for search engines, and the page.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { centralDay } from "@/lib/dates/test-day";
import { countryAt, languagesOf, pathOf } from "@/lib/marketing/search/countries";
import type { Lang } from "@/lib/marketing/search/countries/types";
import CountrySections from "./CountrySections";

type Props = { params: Promise<{ country: string }> };

export async function countryMeta({ params }: Props, lang: Lang): Promise<Metadata> {
  const country = countryAt((await params).country);
  const page = country?.[lang];
  if (!country || !page) return {};
  const meta = pageMeta(pathOf(country, lang), page.title, page.description);
  return { ...meta, alternates: { ...meta.alternates, languages: languagesOf(country) } };
}

export async function CountryRoute({ params, lang }: Props & { lang: Lang }) {
  const country = countryAt((await params).country);
  if (!country?.[lang]) notFound();
  return (
    <SitePage kind="lit" next="country" className={litFonts}>
      <CountrySections country={country} lang={lang} today={centralDay()} />
    </SitePage>
  );
}
