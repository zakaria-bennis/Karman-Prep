import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { section } from "@/lib/marketing/site-copy";
import PartnerMap from "./PartnerMap";

it("draws all 65 partner districts on the map and lists every partner state", () => {
  const html = renderToStaticMarkup(<PartnerMap w={section(105)} />);
  expect(html.match(/class="pm-dot"/g)).toHaveLength(65);
  expect(html).toContain("districts already use Karman.");
  expect(html).toContain("Across 13 states");
  expect(html.match(/class="pm-row"/g)).toHaveLength(13);
  // The animated group never holds the position: a CSS animation's transform would replace it
  // and stack every dot in the corner. Every dot sits inside the 960 by 600 map.
  expect(html).not.toMatch(/class="pm-dot"[^>]*transform=/);
  const places = [...html.matchAll(/translate\(([\d.-]+) ([\d.-]+)\)/g)];
  expect(places).toHaveLength(65);
  for (const [, x, y] of places) {
    expect(Number(x)).toBeGreaterThan(0);
    expect(Number(x)).toBeLessThan(960);
    expect(Number(y)).toBeGreaterThan(0);
    expect(Number(y)).toBeLessThan(600);
  }
});
