// Every admissions guide. The addresses the sitemap reads are in components/site/routes.ts; guides.test.ts
// keeps the two the same.
import { PAKISTAN_GUIDE } from "./pakistan";
import type { Guide } from "./types";

export const GUIDES: readonly Guide[] = [PAKISTAN_GUIDE];

export const guideAt = (slug: string) => GUIDES.find((g) => g.slug === slug);
export const guidePath = (slug: string) => `/sat-prep/${slug}/us-universities`;
