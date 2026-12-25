// Every admissions guide. The addresses the sitemap reads are in components/site/routes.ts; guides.test.ts
// keeps the two the same.
import type { Lang } from "../countries/types";
import { ALGERIA_GUIDE } from "./algeria";
import { ALGERIA_GUIDE_FR } from "./algeria.fr";
import { BANGLADESH_GUIDE } from "./bangladesh";
import { EGYPT_GUIDE } from "./egypt";
import { INDIA_GUIDE } from "./india";
import { KENYA_GUIDE } from "./kenya";
import { MOROCCO_GUIDE } from "./morocco";
import { MOROCCO_GUIDE_FR } from "./morocco.fr";
import { PAKISTAN_GUIDE } from "./pakistan";
import { TUNISIA_GUIDE } from "./tunisia";
import { TUNISIA_GUIDE_FR } from "./tunisia.fr";
import type { Guide, GuideWords } from "./types";
import { keepTogether } from "./words";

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

/** The ones people read in French at school. An address without /fr opens in English (founder, 2026-12-25). */
export const GUIDES_FR: readonly GuideWords[] = [
  MOROCCO_GUIDE_FR,
  ALGERIA_GUIDE_FR,
  TUNISIA_GUIDE_FR,
].map((g) =>
  JSON.parse(JSON.stringify(g), (_, v) => (typeof v === "string" ? keepTogether(v) : v))
);

export const guideAt = (slug: string, lang: Lang = "en"): GuideWords | undefined =>
  (lang === "fr" ? GUIDES_FR : GUIDES).find((g) => g.slug === slug);
export const guidePath = (slug: string, lang: Lang = "en") =>
  `/sat-prep/${slug}${lang === "fr" ? "/fr" : ""}/us-universities`;

/** Each language a guide is written in, for the switch and the search engines (hreflang). */
export const guideLanguages = (slug: string): Record<string, string> | undefined =>
  guideAt(slug, "fr") && {
    en: guidePath(slug),
    fr: guidePath(slug, "fr"),
    "x-default": guidePath(slug),
  };
