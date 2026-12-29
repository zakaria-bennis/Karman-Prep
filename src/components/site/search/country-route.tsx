// What the country routes of every language share: the page's details for search engines, and the page.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { centralDay } from "@/lib/dates/test-day";
import { countryAt, languagesOf, pathOf } from "@/lib/marketing/search/countries";
import { isLang } from "@/lib/marketing/search/countries/languages";
import { sharePicture } from "@/lib/marketing/search/share";
import CountrySections from "./CountrySections";
import { SpokenLanguage } from "./pieces";

type Props = { params: Promise<{ country: string }> };

export async function countryMeta({ params }: Props, lang: string): Promise<Metadata> {
  const country = countryAt((await params).country);
  const page = isLang(lang) && country?.[lang];
  if (!country || !page) return {};
  const meta = pageMeta(
    pathOf(country, lang),
    page.title,
    page.description,
    sharePicture("country", country.slug, lang)
  );
  return { ...meta, alternates: { ...meta.alternates, languages: languagesOf(country) } };
}

export async function CountryRoute({ params, lang }: Props & { lang: string }) {
  const country = countryAt((await params).country);
  if (!isLang(lang) || !country?.[lang]) notFound();
  return (
    <SitePage kind="lit" next="country" className={litFonts}>
      <SpokenLanguage lang={lang} />
      <CountrySections country={country} lang={lang} today={centralDay()} />
    </SitePage>
  );
}
