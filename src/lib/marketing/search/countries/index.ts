// Every country page, in the order the list of them shows. The addresses the sitemap and the middleware read
// are in components/site/routes.ts; countries.test.ts keeps the two the same.
import { HELD_PAGES } from "@/components/site/routes";
import { CHINA } from "./china";
import { INDIA, KENYA } from "./india-kenya";
import { ITALY } from "./italy";
import { ALGERIA, EGYPT, MOROCCO, TUNISIA } from "./north-africa";
import { BANGLADESH, PAKISTAN } from "./pakistan-bangladesh";
import { UNITED_KINGDOM } from "./united-kingdom";
import { TURKEY } from "./turkey";
import { SOUTH_KOREA } from "./south-korea";
import { VIETNAM } from "./vietnam";
import { finished, OTHER_LANGS } from "./languages";
import type { Country, Lang, OtherLang } from "./types";

/** Each version of a page, with the last touch its language needs. */
function inEachLanguage(c: Country): Country {
  const other = OTHER_LANGS.find((l) => c[l]);
  return other ? { ...c, [other]: finished(other, c[other]) } : c;
}

export const pathOf = (c: Pick<Country, "slug">, lang: Lang = "en") =>
  lang === "en" ? `/sat-prep/${c.slug}` : `/sat-prep/${c.slug}/${lang}`;

/** All that are built, the ones that wait for the founder's yes too (HELD_PAGES). */
export const BUILT_COUNTRIES: readonly Country[] = [
  INDIA,
  PAKISTAN,
  BANGLADESH,
  EGYPT,
  MOROCCO,
  ALGERIA,
  TUNISIA,
  KENYA,
  ITALY,
  VIETNAM,
  UNITED_KINGDOM,
  TURKEY,
  CHINA,
  SOUTH_KOREA,
].map(inEachLanguage);

/** The ones a visitor can open: every list of countries is made from this one. */
export const COUNTRIES: readonly Country[] = BUILT_COUNTRIES.filter(
  (c) => !HELD_PAGES.includes(pathOf(c))
);

/** A held page opens only on the computer it is being built on (`next dev`): never on the live site, and never
 *  in a preview of it. */
export const showsHeld = () => process.env.NODE_ENV === "development";

/** The country at an address. One that waits for a yes is not found, except in development. */
export const countryAt = (slug: string) =>
  (showsHeld() ? BUILT_COUNTRIES : COUNTRIES).find((c) => c.slug === slug);

/** The one other language a country's page is written in, if there is one. */
export const otherLangOf = (c: Country): OtherLang | undefined => OTHER_LANGS.find((l) => c[l]);

/** Each language a page is written in, for the switch and the search engines (hreflang). Only versions of one
 *  page point at each other: Kenya's page is not another version of Egypt's. */
export function languagesOf(c: Country): Record<string, string> | undefined {
  const other = otherLangOf(c);
  return other && { en: pathOf(c), [other]: pathOf(c, other), "x-default": pathOf(c) };
}
