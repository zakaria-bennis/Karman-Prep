// @vitest-environment node
// What a page asks for first is what its opening shows: every file is there, and is one the page itself draws, so
// nothing is fetched for nothing. On each width a page asks for the pictures of that width alone.
import { existsSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import SchoolsSections from "./audience/SchoolsSections";
import TutorsSections from "./audience/TutorsSections";
import ProgramSections from "./program/ProgramSections";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: vi.fn(), usePathname: () => "/" }));

const PAGES = {
  "SAT Program": <ProgramSections cohorts={[]} />,
  Schools: <SchoolsSections />,
  "For tutors": <TutorsSections start="/" />,
};
const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "";

describe.each(Object.entries(PAGES))("%s", (_, page) => {
  const html = renderToStaticMarkup(page);
  const asked = (html.match(/<link[^>]*rel="preload"[^>]*as="image"[^>]*>/g) ?? []).map((tag) => ({
    href: attr(tag, "href"),
    media: attr(tag, "media"),
  }));
  const sets = (tags: RegExpMatchArray | null) =>
    new Map((tags ?? []).map((tag) => [attr(tag, tag.startsWith("<l") ? "href" : "src"), tag]));
  const links = sets(html.match(/<link[^>]*as="image"[^>]*>/g));
  const pictures = sets(html.match(/<img[^>]*>/g));
  const drawn = new Set((html.match(/<img[^>]*>/g) ?? []).map((tag) => attr(tag, "src")));

  it("asks first for pictures its opening draws, the day's or the night's", () => {
    expect(asked.length).toBeGreaterThan(0);
    for (const { href, media } of asked) {
      expect(existsSync(`public${href}`), href).toBe(true);
      expect(drawn, href).toContain(href);
      expect(media).toContain(
        `(prefers-color-scheme: ${href.endsWith("-night.webp") ? "dark" : "light"})`
      );
    }
  });

  it("asks for the same size of a picture as the page draws, and every size is there", () => {
    for (const [href, link] of links) {
      const set = attr(link, "imageSrcSet") || attr(link, "imagesrcset");
      const img = pictures.get(href)!;
      expect(set, href).toBe(attr(img, "srcSet") || attr(img, "srcset"));
      expect(attr(link, "imageSizes") || attr(link, "imagesizes")).toBe(attr(img, "sizes"));
      for (const one of set.split(", ").filter(Boolean))
        expect(existsSync(`public${one.split(" ")[0]}`), one).toBe(true);
    }
    // what a phone is sent first has a narrower file
    const phone = asked.filter(({ media }) => !media.includes("min-width"));
    expect(phone.some(({ href }) => attr(pictures.get(href)!, "sizes"))).toBe(true);
  });

  it("asks a phone for no more than its first screen", () => {
    const phone = asked.filter(
      ({ media }) => !media.includes("min-width") && media.includes("dark")
    );
    expect(phone.length).toBeGreaterThan(0);
    expect(phone.length).toBeLessThanOrEqual(2);
  });
});
