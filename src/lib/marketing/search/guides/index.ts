// Every admissions guide. The addresses the sitemap reads are in components/site/routes.ts; guides.test.ts
// keeps the two the same.
import {
  finished,
  isGuideLang,
  OTHER_LANGS,
  type GuideLang,
  type Lang,
} from "../countries/languages";
import { ALGERIA_GUIDE } from "./algeria";
import { ALGERIA_GUIDE_FR } from "./algeria.fr";
import { BANGLADESH_GUIDE } from "./bangladesh";
import { BANGLADESH_GUIDE_BN } from "./bangladesh.bn";
import { EGYPT_GUIDE } from "./egypt";
import { EGYPT_GUIDE_AR } from "./egypt.ar";
import { INDIA_GUIDE } from "./india";
import { INDIA_GUIDE_HI } from "./india.hi";
import { KENYA_GUIDE } from "./kenya";
import { MOROCCO_GUIDE } from "./morocco";
import { MOROCCO_GUIDE_FR } from "./morocco.fr";
import { PAKISTAN_GUIDE } from "./pakistan";
import { PAKISTAN_GUIDE_UR } from "./pakistan.ur";
import { TUNISIA_GUIDE } from "./tunisia";
import { TUNISIA_GUIDE_FR } from "./tunisia.fr";
import type { Guide, GuideWords } from "./types";

export const GUIDES: readonly Guide[] = [
  INDIA_GUIDE,
  PAKISTAN_GUIDE,
  BANGLADESH_GUIDE,
  EGYPT_GUIDE,
  MOROCCO_GUIDE,
  ALGERIA_GUIDE,
  TUNISIA_GUIDE,
  KENYA_GUIDE,
];

/** The same guides in the language students there study in (founder, 2026-12-25). An address without a language
 *  opens in English. */
const WRITTEN: Record<Exclude<GuideLang, "en">, readonly GuideWords[]> = {
  fr: [MOROCCO_GUIDE_FR, ALGERIA_GUIDE_FR, TUNISIA_GUIDE_FR],
  bn: [BANGLADESH_GUIDE_BN],
  ur: [PAKISTAN_GUIDE_UR],
  hi: [INDIA_GUIDE_HI],
  ar: [EGYPT_GUIDE_AR],
};
export const TRANSLATED = OTHER_LANGS.filter((lang): lang is keyof typeof WRITTEN =>
  isGuideLang(lang)
).flatMap((lang) => WRITTEN[lang].map((guide) => ({ lang, guide: finished(lang, guide) })));

export const guideAt = (slug: string, lang: Lang = "en"): GuideWords | undefined =>
  lang === "en"
    ? GUIDES.find((g) => g.slug === slug)
    : TRANSLATED.find((t) => t.lang === lang && t.guide.slug === slug)?.guide;
export const guidePath = (slug: string, lang: Lang = "en") =>
  `/sat-prep/${slug}${lang === "en" ? "" : `/${lang}`}/us-universities`;

/** The language a guide has besides English, if there is one. */
export const otherGuideLang = (slug: string) => TRANSLATED.find((t) => t.guide.slug === slug)?.lang;

/** Each language a guide is written in, for the switch and the search engines (hreflang). */
export function guideLanguages(slug: string): Record<string, string> | undefined {
  const other = otherGuideLang(slug);
  return (
    other && {
      en: guidePath(slug),
      [other]: guidePath(slug, other),
      "x-default": guidePath(slug),
    }
  );
}
