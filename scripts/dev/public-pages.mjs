// The public marketing pages, read from SITE_PAGES in src/components/site/routes.ts, so the audits
// (public-contrast-check.mjs, public-lighthouse.mjs) follow the site's own list without a copy of it.
import { readFileSync } from "node:fs";

export function publicPages() {
  const src = readFileSync(new URL("../../src/components/site/routes.ts", import.meta.url), "utf8");
  const routes = Object.fromEntries(
    [...src.matchAll(/^\s+(\w+): "(\/[^"]*)",$/gm)].map(([, key, path]) => [key, path])
  );
  const list = src.match(/export const SITE_PAGES = \[([\s\S]*?)\] as const/);
  if (!list) throw new Error("SITE_PAGES not found in routes.ts");
  const pages = [...list[1].matchAll(/ROUTES\.(\w+)/g)].map(([, key]) => {
    if (!routes[key]) throw new Error(`ROUTES.${key} not found in routes.ts`);
    return routes[key];
  });
  if (!pages.length) throw new Error("SITE_PAGES is empty");
  return pages;
}
