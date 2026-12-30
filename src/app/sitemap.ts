// sitemap.xml from the public marketing pages in src/lib/marketing/public-pages.ts, each with the day it last
// changed when the build knows it (scripts/build/page-dates.mjs).

import type { MetadataRoute } from "next";
import { PUBLIC_SITEMAP_PATHS, siteOrigin } from "@/lib/marketing/public-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  const dates = JSON.parse(process.env.KP_PAGE_DATES || "{}") as Record<string, string>;
  return PUBLIC_SITEMAP_PATHS.map((path) => ({
    url: origin + path,
    ...(dates[path] && { lastModified: dates[path] }),
  }));
}
