// ============================================================
// open-next.config.ts — OpenNext for Cloudflare configuration.
//
// This file controls how OpenNext builds the Next.js app into a
// Cloudflare-deployable artifact under .open-next/.
//
// Page cache: the pages Next.js builds once (the marketing pages
// that read nothing per visitor, the legal pages, robots.txt and
// the sitemap) are served from the Worker's own static assets,
// exactly as the build drew them, never drawn again per visit
// (launch checklist, "Server-side caching enabled for public
// pages", 2026-12-10). `opennextjs-cloudflare deploy` copies them
// into the assets; nothing else is needed in Cloudflare. This
// cache is read-only, so it serves no page with a `revalidate`.
//
// Future upgrade path (each needs the founder in Cloudflare):
//   - Pages that change with the date (home, the Program, pricing,
//     the FAQ, private tutoring) are drawn per visit. To build them
//     once and refresh them on a timer (ISR), swap this for the R2
//     adapter (`r2IncrementalCache`, a bucket bound as
//     NEXT_INC_CACHE_R2_BUCKET) with a queue (`memoryQueue` and a
//     WORKER_SELF_REFERENCE service binding), and let the refresh
//     request (header x-prerender-revalidate) past the site lock.
//   - For tag-based cache invalidation, add a tagCache adapter.
//
// See https://opennext.js.org/cloudflare for the full options.
// ============================================================

import type { IncrementalCache } from "@opennextjs/aws/types/overrides.js";
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";
import { pageCacheKey } from "./src/lib/cache/page-cache-key";

// Next.js 16.3.8 asks for a built page by a new kind of name that OpenNext 1.19 does not file it
// under, so each name is turned back into the page's path first (src/lib/cache/page-cache-key.ts).
const pageCache: IncrementalCache = {
  name: staticAssetsIncrementalCache.name,
  get: (key, cacheType) => staticAssetsIncrementalCache.get(pageCacheKey(key), cacheType),
  set: (key, value, cacheType) =>
    staticAssetsIncrementalCache.set(pageCacheKey(key), value, cacheType),
  // Read-only: it writes and deletes nothing (it only logs that it cannot).
  delete: () => staticAssetsIncrementalCache.delete(),
};

export default defineCloudflareConfig({
  incrementalCache: pageCache,
});
