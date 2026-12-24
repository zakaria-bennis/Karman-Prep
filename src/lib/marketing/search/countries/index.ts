// Every country page, in the order the list of them shows. The addresses the sitemap and the middleware read
// are in components/site/routes.ts; index.test.ts keeps the two the same.
import { INDIA, KENYA } from "./india-kenya";
import { ALGERIA, EGYPT, MOROCCO, TUNISIA } from "./north-africa";
import { BANGLADESH, PAKISTAN } from "./pakistan-bangladesh";
import type { Country, Lang } from "./types";

export const COUNTRIES: readonly Country[] = [
  INDIA,
  PAKISTAN,
  BANGLADESH,
  EGYPT,
  MOROCCO,
  ALGERIA,
  TUNISIA,
  KENYA,
];

export const countryAt = (slug: string) => COUNTRIES.find((c) => c.slug === slug);

export const pathOf = (c: Pick<Country, "slug">, lang: Lang = "en") =>
  lang === "fr" ? `/sat-prep/${c.slug}/fr` : `/sat-prep/${c.slug}`;

/** Each language a page is written in, for the search engines (hreflang). Only versions of one page point at
 *  each other: Kenya's page is not another version of Egypt's. */
export function languagesOf(c: Country): Record<string, string> | undefined {
  if (!c.fr) return undefined;
  return { en: pathOf(c), fr: pathOf(c, "fr"), "x-default": pathOf(c) };
}
