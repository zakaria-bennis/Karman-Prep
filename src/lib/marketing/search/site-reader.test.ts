// @vitest-environment node
// The script that reads the live site the way a search engine does (scripts/site/check-search-pages.mjs).
import { expect, it } from "vitest";
import { faults, readPage } from "../../../../scripts/site/check-search-pages.mjs";

const page = (at: string, more = "", title = at) =>
  `<html lang="en"><head><title>${title}</title><meta name="description" content="About ${title}"/>` +
  `<link rel="canonical" href="https://karmanprep.com${at}"/><meta property="og:image" content="/a.jpg"/>${more}` +
  `</head><body><h1>Hi</h1></body></html>`;
const pair =
  '<link rel="alternate" hrefLang="en" href="https://karmanprep.com/a"/><link rel="alternate" hrefLang="fr" href="https://karmanprep.com/a/fr"/>';
const site = (html: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(html).map(([at, h]) => [
      at,
      { status: 200, header: "", from: ["/"], ...readPage(h, at) },
    ])
  );

it("passes a page and its translation that name each other", () => {
  const pages = site({ "/a": page("/a", pair), "/a/fr": page("/a/fr", pair) });
  expect(pages["/a"].languages).toEqual({ en: "/a", fr: "/a/fr" });
  expect(faults("/a", pages)).toEqual([]);
  expect(faults("/a/fr", pages)).toEqual([]);
});

it("names what is missing", () => {
  const pages = site({
    "/a": page("/a", pair),
    "/a/fr": page("/a/fr"),
    "/b": page("/c", '<meta name="robots" content="noindex"/>', "/a"),
  });
  expect(faults("/a", pages)).toContain("its fr version /a/fr names other languages");
  expect(faults("/b", { ...pages, "/b": { ...pages["/b"], from: [] } })).toEqual([
    "asks not to be listed",
    "its own address is given as /c",
    "same title as /a",
    "same description as /a",
    "no page links to it",
  ]);
  expect(faults("/b", { ...pages, "/b": { ...pages["/b"], status: 404 } })).toEqual([
    "answers 404",
  ]);
});
