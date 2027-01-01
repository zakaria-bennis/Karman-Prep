// @vitest-environment node
// What a page asks for first is what its opening shows: every file is there, and is one the page itself draws, so
// nothing is fetched for nothing. On each width a page asks for the pictures of that width alone.
import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import SchoolsSections from "./audience/SchoolsSections";
import TutorsSections from "./audience/TutorsSections";
import ResearchSections from "./company/ResearchSections";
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

  it("asks a phone for no more than its first screen", () => {
    const phone = asked.filter(
      ({ media }) => !media.includes("min-width") && media.includes("dark")
    );
    expect(phone.length).toBeGreaterThan(0);
    expect(phone.length).toBeLessThanOrEqual(2);
  });
});

it("The museum asks first for the photograph its styles put up, the day's and the dusk's", () => {
  const html = renderToStaticMarkup(<ResearchSections />);
  const css = readFileSync("src/app/(site)/styles/gallery.css", "utf8");
  for (const [hour, scheme] of [
    ["day", "light"],
    ["dusk", "dark"],
  ]) {
    const file = `/gallery/open-${hour}.webp`;
    expect(css).toContain(`url("${file}")`);
    const link = html.match(new RegExp(`<link[^>]*href="${file}"[^>]*>`))?.[0] ?? "";
    expect(attr(link, "media")).toContain(`(prefers-color-scheme: ${scheme})`);
  }
});
