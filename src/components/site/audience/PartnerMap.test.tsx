import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { section } from "@/lib/marketing/site-copy";
import PartnerMap from "./PartnerMap";
import { ringRoom, roomAbove } from "./partner-map-geo";

it("draws all 65 partner districts on the map and lists every partner state", () => {
  const html = renderToStaticMarkup(<PartnerMap w={section(105)} />);
  expect(html.match(/class="pm-dot"/g)).toHaveLength(65);
  expect(html).toContain("districts already use Karman");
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

it("leaves the top of a phone's map clear for the Back button, and squashes nothing", () => {
  const to = roomAbove({ x: 10, y: 20, w: 160, h: 100 }, 0.2);
  expect(to.h).toBe(125);
  expect(to.w / to.h).toBeCloseTo(1.6);
  expect(to.y + to.h).toBe(120); // the same bottom edge: all the new room is above
  expect(to.x + to.w / 2).toBe(90); // still centered
});

it("gives rings to one dot of a crowd, the one in the thick of it, and to every dot that stands alone", () => {
  const crowd: [number, number][] = [
    [0, 0],
    [9, 0],
    [18, 0],
    [200, 0],
  ];
  const room = ringRoom(crowd);
  expect(room.map((r) => r > 20)).toEqual([false, true, false, true]);
  // flown in five times nearer, the whole crowd has the room
  expect(room.every((r) => r * 5 >= 20)).toBe(true);
});
