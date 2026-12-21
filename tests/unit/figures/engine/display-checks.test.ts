/** The drawing rules catch two bars that look alike, an oval circle and a line through a word. */
import { describe, expect, it } from "vitest";
import {
  crossedTexts,
  figureProblems,
  lookAlikes,
  ovalCircle,
} from "@/lib/figures/engine/display-checks";
import { HOUSE } from "@/lib/figures/engine/house";
import { boxForWidth } from "@/lib/figures/engine/index";
import type { Scene, SceneItem } from "@/lib/figures/engine/scene";
import { parseFigureSpecs } from "@/lib/figures/engine/spec";

const scene = (items: object[]) =>
  ({ items: items as SceneItem[], issues: [] }) as unknown as Scene;
const name = (text: string, x: number) => ({
  t: "text",
  partId: "legend",
  text,
  x,
  y: 50,
  size: 14,
  anchor: "start",
  role: "ink",
});
const box = (over: object) => ({
  t: "rect",
  partId: "legend",
  x: 0,
  y: 40,
  width: 12,
  height: 12,
  role: "ink",
  ...over,
});

describe("two series in a legend", () => {
  it("are alike when only their shade differs", () => {
    const s = scene([
      box({ fill: "shade" }),
      name("2020", 20),
      box({ fill: "shadeStrong" }),
      name("2021", 90),
    ]);
    expect(lookAlikes(s).map((p) => p.code)).toEqual(["look_alike"]);
  });
  it("differ when one is striped", () => {
    const s = scene([
      box({ fill: "shade" }),
      name("2020", 20),
      box({ pattern: "hatch" }),
      name("2021", 90),
    ]);
    expect(lookAlikes(s)).toEqual([]);
  });
});

it("sees a line run through a word, and not one that passes beside it", () => {
  const word = { ...name("height", 20), partId: "label" };
  const line = (y: number) => ({
    t: "path",
    partId: "l",
    d: `M0 ${y}L200 ${y}`,
    weight: "line",
    role: "ink",
  });
  expect(crossedTexts(scene([word, line(46)])).map((p) => p.code)).toEqual(["crossed_text"]);
  expect(crossedTexts(scene([word, line(90)]))).toEqual([]);
});

describe("a circle on a grid", () => {
  const parsed = parseFigureSpecs({
    version: "figure-spec/1",
    type: "plane",
    frame: { x: [-6, 6], y: [-6, 6], step: 2 },
    parts: [
      { kind: "point", id: "o", x: 0, y: 0 },
      { kind: "circle", id: "c", center: "o", radius: 4 },
    ],
    labels: [],
    marks: [],
  });
  it("is drawn round at every size a student sees", () => {
    if (!parsed.ok) throw new Error(parsed.errors.join("; "));
    for (const width of [570, 344, 274])
      expect(ovalCircle(parsed.specs[0], { width, height: width * 0.75 })).toEqual([]);
  });
  it("has nothing wrong with it", () => {
    if (!parsed.ok) throw new Error(parsed.errors.join("; "));
    expect(figureProblems(parsed.specs[0]).filter((p) => p.code !== "crossed_text")).toEqual([]);
  });
});

describe("a drawn shape on the narrowest phone", () => {
  // An inscribed angle and the central angle on the same arc, each with its measure.
  const shape = parseFigureSpecs({
    version: "figure-spec/1",
    type: "geometry2d",
    parts: [
      { kind: "point", id: "O", x: 200, y: 200 },
      { kind: "point", id: "A", x: 151, y: 287 },
      { kind: "point", id: "B", x: 249, y: 287 },
      { kind: "point", id: "C", x: 163, y: 107 },
      { kind: "circle", id: "c", center: "O", radius: 100 },
      { kind: "segment", id: "oa", from: "O", to: "A" },
      { kind: "segment", id: "ob", from: "O", to: "B" },
      { kind: "segment", id: "ca", from: "C", to: "A" },
      { kind: "segment", id: "cb", from: "C", to: "B" },
      { kind: "angle", id: "o", from: "A", vertex: "O", to: "B" },
      { kind: "angle", id: "i", from: "A", vertex: "C", to: "B" },
    ],
    labels: [
      { on: "A", text: "A" },
      { on: "B", text: "B" },
      { on: "C", text: "C" },
      { on: "o", text: "58°" },
      { on: "i", text: "y°" },
    ],
    marks: [],
  });
  it("keeps every label, each inside its angle", () => {
    if (!shape.ok) throw new Error(shape.errors.join("; "));
    expect(figureProblems(shape.specs[0])).toEqual([]);
  });
  it("keeps its text at 12px or more", () => {
    if (!shape.ok) throw new Error(shape.errors.join("; "));
    const box = boxForWidth(shape.specs[0], 274);
    expect((HOUSE.font * 274) / box.width).toBeGreaterThanOrEqual(HOUSE.minFontOnScreen);
  });
});
