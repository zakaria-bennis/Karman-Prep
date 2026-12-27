// The public marketing pages, read from SITE_PAGES in src/components/site/routes.ts, so the audits
// (public-contrast-check.mjs, public-lighthouse.mjs) follow the site's own list without a copy of it.
import { readFileSync } from "node:fs";

/** A list of addresses in routes.ts, without the ones that wait for the founder's yes (HELD_PAGES). */
function listOf(src, name) {
  const found = src.match(new RegExp(`export const ${name} = \\(?\\s*\\[([^\\]]*)\\]`));
  if (!found) throw new Error(`${name} not found in routes.ts`);
  const held = src.match(/export const HELD_PAGES[^=]*= \[([^\]]*)\]/)?.[1] ?? "";
  const open = [...found[1].matchAll(/"([^"]+)"/g)]
    .map(([, at]) => at)
    .filter((at) => !held.includes(`"${at}"`));
  if (!open.length) throw new Error(`${name} is empty`);
  return open;
}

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
  // every country page is drawn by one file, and every guide by another: the first of each stands for the rest. Each
  // state's page is its own, so all of them are checked
  for (const name of ["SAT_PREP_PAGES", "GUIDE_PAGES"]) pages.push(listOf(src, name)[0]);
  pages.push(...listOf(src, "STATE_PAGES"));
  return pages;
}

/** Every page made to be found in search, in every language: the college list, the countries, their guides, and the
 *  states that are open. */
export function searchPages() {
  const src = readFileSync(new URL("../../src/components/site/routes.ts", import.meta.url), "utf8");
  const all = ["SAT_PREP_PAGES", "GUIDE_PAGES"].flatMap((name) => listOf(src, name));
  const rest = publicPages().filter((at) => /^\/sat-(scores|prep$)/.test(at));
  return [...rest, ...all];
}
