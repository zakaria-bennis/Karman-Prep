// What a search result and a shared link say about each public page: every page in the sitemap has a title
// and a description of its own, its own address, and Karman's share picture; a country page, a guide or a state page has a
// share picture no other page has.
import type { Metadata } from "next";
import { describe, expect, it, vi } from "vitest";
import { SHARE_PICTURE } from "@/components/site/meta";
import { HELD_PAGES, ROUTES } from "@/components/site/routes";
import sitemap from "@/app/sitemap";
import { siteOrigin } from "@/lib/marketing/public-pages";

vi.mock("server-only", () => ({}));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "", className: "" }) }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  redirect: vi.fn(),
  useRouter: vi.fn(),
  usePathname: vi.fn(),
}));
vi.mock("@/components/site/SitePage", () => ({ default: () => null }));
vi.mock("@/lib/reserve/buyer", () => ({ reserveProfile: vi.fn() }));
vi.mock("@/lib/reserve/service", () => ({ openReservation: vi.fn() }));
vi.mock("@/app/(site)/reserve/actions", () => ({}));
vi.mock("@/app/(site)/lead-actions", () => ({}));

const PAGES = import.meta.glob("./**/page.tsx");
const load = async (route: string) => {
  const found = PAGES[route === "/" ? "./page.tsx" : `.${route}/page.tsx`];
  if (found) return ((await found()) as { metadata: Metadata }).metadata;
  // a country's page works its details out from the address
  const [, country, lang, guide = ""] = route.match(
    /^\/sat-prep\/([a-z]+)(?:\/([a-z]{2}))?(\/us-universities)?$/
  )!;
  const under = `${lang ? "/[lang]" : ""}${guide}`;
  const page = (await PAGES[`./sat-prep/[country]${under}/page.tsx`]()) as {
    generateMetadata(p: { params: Promise<{ country: string; lang: string }> }): Promise<Metadata>;
  };
  return page.generateMetadata({ params: Promise.resolve({ country, lang }) });
};
const listed = sitemap().map(({ url }) => url.slice(siteOrigin().length) || "/");

describe("each public page's details", () => {
  it("are its own: title, description, address and picture", { timeout: 60_000 }, async () => {
    const pages = await Promise.all(
      // a page that waits for a yes too: a fault in it must not wait for the day it goes out
      [...listed, ...HELD_PAGES, ROUTES.reserve, ROUTES.privateStart, ROUTES.call].map(
        async (route) => ({ route, meta: await load(route) })
      )
    );
    const titles = pages.map(({ meta }) => (meta.title as { absolute: string }).absolute);
    expect(new Set(titles).size).toBe(pages.length);
    expect(new Set(pages.map(({ meta }) => meta.description)).size).toBe(pages.length);
    const own: string[] = [];
    for (const { route, meta } of pages) {
      expect(meta.description, route).toBeTruthy();
      // a search result cuts off what is longer, and a title that never says who we are is a stranger's
      const title = (meta.title as { absolute: string }).absolute;
      expect(title.length, title).toBeLessThanOrEqual(60);
      expect(title, route).toContain("Karman Prep");
      expect(meta.description!.length, `${route}: ${meta.description}`).toBeLessThanOrEqual(170);
      expect(`${JSON.stringify(meta.title)} ${meta.description}`, route).not.toMatch(
        /—|undefined|NaN/
      );
      expect(meta.alternates?.canonical, route).toBe(route);
      expect(meta.openGraph, route).toMatchObject({ url: route });
      const [picture] = meta.openGraph!.images as (typeof SHARE_PICTURE)[];
      if (route.startsWith(`${ROUTES.satPrep}/`) || route.startsWith("/sat-scores/")) {
        expect(picture.url, route).toMatch(/^\/site\/share\/[a-z0-9-]+\.jpg$/);
        own.push(picture.url);
      } else expect(picture, route).toEqual(SHARE_PICTURE);
    }
    expect(own.length).toBeGreaterThan(0);
    expect(new Set(own).size).toBe(own.length);
  });

  it("leave Reserve out of the sitemap: a visitor with no account is sent to sign up", () => {
    expect(listed).toContain(ROUTES.program);
    expect(listed).not.toContain(ROUTES.reserve);
  });
});
