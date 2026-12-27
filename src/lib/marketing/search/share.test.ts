// Every country page and guide has a share picture of its own, drawn from what the page says today.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { countryMeta } from "@/components/site/search/country-route";
import { guideMeta } from "@/components/site/search/guide-route";
import { BUILT_COUNTRIES, COUNTRIES } from "./countries";
import { LANGUAGES, type Lang } from "./countries/languages";
import { guideAt } from "./guides";
import { countryCard, guideCard, sharePicture } from "./share";
import { BUILT_STATES } from "./states";

// only Next's own build can load the fonts
vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));

/** A country that waits for the founder's yes has its pictures drawn too, ready for the day it opens. */
const PAGES = BUILT_COUNTRIES.flatMap((c) =>
  (Object.keys(LANGUAGES) as Lang[]).flatMap((lang) => [
    ...(c[lang] ? [{ kind: "country" as const, slug: c.slug, lang }] : []),
    ...(guideAt(c.slug, lang) ? [{ kind: "guide" as const, slug: c.slug, lang }] : []),
  ])
);
const cardOf = (p: (typeof PAGES)[number]) =>
  (p.kind === "guide" ? guideCard : countryCard)(p.slug, p.lang)!;

it("every page's picture is drawn, and says what the page says now", () => {
  const drawn = readdirSync(join(process.cwd(), "public/site/share")).sort();
  const wanted = [
    ...PAGES.map((p) => sharePicture(p.kind, p.slug, p.lang)),
    ...BUILT_STATES.map((s) => sharePicture("state", s.facts.slug, "en")),
  ]
    .map((p) => p.url.split("/").pop())
    .sort();
  expect(drawn, "run: npx tsx scripts/design/share-pictures.mts").toEqual(wanted);
});

it("no two pages in a language share the same three scores and words", () => {
  const said = PAGES.map((p) => p.lang + JSON.stringify(cardOf(p).rows));
  expect(new Set(said).size).toBe(said.length);
});

it("a page in another language has no English left in its picture's note", () => {
  for (const p of PAGES.filter((x) => x.lang !== "en"))
    expect(cardOf(p).note, `${p.kind} ${p.slug} ${p.lang}`).not.toBe(
      cardOf({ ...p, lang: "en" }).note
    );
});

it("Beirut's minimums always say they are for early admission", () => {
  const early = /early admission|admission anticipée|القبول المبكر/;
  for (const p of PAGES)
    for (const row of cardOf(p).rows)
      if (row.name === "AU Beirut") expect(row.about, `${p.slug} ${p.lang}`).toMatch(early);
});

it("the pages hand their own picture to the apps that show a link", async () => {
  // a held page hands out nothing: its address is not found
  const open = PAGES.filter((p) => COUNTRIES.some((c) => c.slug === p.slug));
  for (const { kind, slug, lang } of open) {
    const meta = await (kind === "guide" ? guideMeta : countryMeta)(
      { params: Promise.resolve({ country: slug }) },
      lang
    );
    const { url, alt } = sharePicture(kind, slug, lang);
    expect(meta.openGraph?.images).toEqual([expect.objectContaining({ url, alt })]);
    expect(meta.twitter?.images).toEqual([{ url, alt }]);
  }
});
