// Every country page, in the order the list of them shows. The addresses the sitemap and the middleware read
// are in components/site/routes.ts; index.test.ts keeps the two the same.
import { INDIA, KENYA } from "./india-kenya";
import { ALGERIA, EGYPT, MOROCCO, TUNISIA } from "./north-africa";
import { BANGLADESH, PAKISTAN } from "./pakistan-bangladesh";
import { finished, OTHER_LANGS } from "./languages";
import type { Country, Lang, OtherLang } from "./types";

/** Each version of a page, with the last touch its language needs. */
function inEachLanguage(c: Country): Country {
  const other = OTHER_LANGS.find((l) => c[l]);
  return other ? { ...c, [other]: finished(other, c[other]) } : c;
}

export const COUNTRIES: readonly Country[] = [
  INDIA,
  PAKISTAN,
  BANGLADESH,
  EGYPT,
  MOROCCO,
  ALGERIA,
  TUNISIA,
  KENYA,
].map(inEachLanguage);

export const countryAt = (slug: string) => COUNTRIES.find((c) => c.slug === slug);

/** The one other language a country's page is written in, if there is one. */
export const otherLangOf = (c: Country): OtherLang | undefined => OTHER_LANGS.find((l) => c[l]);

export const pathOf = (c: Pick<Country, "slug">, lang: Lang = "en") =>
  lang === "en" ? `/sat-prep/${c.slug}` : `/sat-prep/${c.slug}/${lang}`;

/** Each language a page is written in, for the switch and the search engines (hreflang). Only versions of one
 *  page point at each other: Kenya's page is not another version of Egypt's. */
export function languagesOf(c: Country): Record<string, string> | undefined {
  const other = otherLangOf(c);
  return other && { en: pathOf(c), [other]: pathOf(c, other), "x-default": pathOf(c) };
}
