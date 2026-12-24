// Every admissions guide. The addresses the sitemap reads are in components/site/routes.ts; guides.test.ts
// keeps the two the same.
import { ALGERIA_GUIDE } from "./algeria";
import { BANGLADESH_GUIDE } from "./bangladesh";
import { EGYPT_GUIDE } from "./egypt";
import { INDIA_GUIDE } from "./india";
import { KENYA_GUIDE } from "./kenya";
import { MOROCCO_GUIDE } from "./morocco";
import { PAKISTAN_GUIDE } from "./pakistan";
import { TUNISIA_GUIDE } from "./tunisia";
import type { Guide } from "./types";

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

export const guideAt = (slug: string) => GUIDES.find((g) => g.slug === slug);
export const guidePath = (slug: string) => `/sat-prep/${slug}/us-universities`;
