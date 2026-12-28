import { describe, expect, it } from "vitest";
import { MARCH_PROGRAM, NEXT_PROGRAMS, TRACK_RECORD, formatPrice } from "./offer";
import { llmsText } from "./llms";
import { PUBLIC_SITEMAP_PATHS, siteOrigin } from "./public-pages";

const before = llmsText(new Date("2026-12-24T18:00:00Z"));

describe("llms.txt", () => {
  it("has every slot filled, the price from offer.ts and the source beside the result", () => {
    expect(before).not.toMatch(/undefined|NaN|\{|—/);
    expect(before).toContain(formatPrice(MARCH_PROGRAM.price));
    const results = before.split("## Results")[1].split("##")[0];
    expect(results).toContain(String(TRACK_RECORD.averageGain));
    expect(results).toContain(TRACK_RECORD.sourceLabel);
  });

  it("names only cohorts still open", () => {
    expect(before).toContain(NEXT_PROGRAMS[0].startLabel);
    expect(before).not.toContain(MARCH_PROGRAM.startLabel);
    const later = llmsText(new Date("2027-02-25T18:00:00Z"));
    expect(later).not.toContain(NEXT_PROGRAMS[0].startLabel);
    expect(later).toContain(NEXT_PROGRAMS[1].startLabel);
    expect(llmsText(new Date("2028-01-01T18:00:00Z"))).not.toContain("Open now");
  });

  it("links only to pages in the sitemap", () => {
    const links = [...before.matchAll(/\]\((.+?)\)/g)].map((m) => m[1].slice(siteOrigin().length));
    expect(links.length).toBeGreaterThan(8);
    links.forEach((l) => expect(PUBLIC_SITEMAP_PATHS, l).toContain(l));
  });
});
