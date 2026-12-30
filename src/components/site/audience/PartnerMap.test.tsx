import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { section } from "@/lib/marketing/site-copy";
import PartnerMap from "./PartnerMap";
import { PARTNER_SPREAD } from "@/data/partners/partner-spread";
import { apart, dotRoom, roomAbove } from "./partner-map-geo";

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

it("shows one dot of a crowd, the one in the thick of it, and every dot that stands alone", () => {
  const crowd: [number, number][] = [
    [0, 0],
    [9, 0],
    [18, 0],
    [200, 0],
  ];
  const room = dotRoom(crowd);
  expect(room.map((r) => r > 20)).toEqual([false, true, false, true]);
  // flown in five times nearer, the whole crowd has the room
  expect(room.every((r) => r * 5 >= 20)).toBe(true);
});

it("shows most districts on the whole map at once, and moves crowded ones apart when it flies in", () => {
  const room = dotRoom(Object.values(PARTNER_SPREAD));
  expect(room.filter((r) => r >= 10).length).toBeGreaterThanOrEqual(48);
  const at = apart(
    [
      [0, 0],
      [0, 0],
      [1, 0],
      [50, 0],
    ],
    9
  );
  expect(at[3]).toEqual([50, 0]);
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      expect(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1])).toBeGreaterThan(8.9);
});
