import { describe, expect, it } from "vitest";
import { crossedTexts, FIGURE_WIDTHS } from "@/lib/figures/engine/display-checks";
import { boxForWidth, buildScene } from "@/lib/figures/engine/index";
import type { Scene, SceneItem } from "@/lib/figures/engine/scene";
import { parseFigureSpecs } from "@/lib/figures/engine/spec";

type Pt = [number, number];
type TextItem = Extract<SceneItem, { t: "text" }>;

/** A plane from -8 to 8 with a line through each pair of points, as a phone or laptop draws it. */
function draw(lines: [Pt, Pt][], width: number): Scene {
  const parsed = parseFigureSpecs({
    version: "figure-spec/1",
    type: "plane",
    frame: { x: [-8, 8], y: [-8, 8], step: 1, labelStep: 2, originLabel: "O", arrows: true },
    parts: lines.flatMap(([a, b], i) => [
      { kind: "point", id: `a${i}`, x: a[0], y: a[1] },
      { kind: "point", id: `b${i}`, x: b[0], y: b[1] },
      { kind: "line", id: `l${i}`, from: `a${i}`, to: `b${i}`, arrows: false },
    ]),
    labels: [],
    marks: [],
  });
  if (!parsed.ok) throw new Error(parsed.errors.join("; "));
  return buildScene(parsed.specs[0], boxForWidth(parsed.specs[0], width));
}
const texts = (s: Scene) => s.items.filter((i): i is TextItem => i.t === "text");
const words = (s: Scene) => texts(s).map((t) => t.text);

const CROSSINGS: [string, [Pt, Pt][]][] = [
  [
    "a line through the numbers under the x-axis",
    [
      [
        [-8, -4],
        [8, 3],
      ],
    ],
  ],
  [
    "a line through the numbers left of the y-axis",
    [
      [
        [-2, -8],
        [1, 8],
      ],
    ],
  ],
  [
    "a line through the origin's label",
    [
      [
        [-6, -6],
        [6, 6],
      ],
    ],
  ],
  [
    "two lines that meet at a number",
    [
      [
        [-8, 4],
        [4, -8],
      ],
      [
        [-6, -8],
        [6, 0],
      ],
    ],
  ],
];

describe("numbers a graph runs through", () => {
  it.each(CROSSINGS)("%s: none is crossed, none is lost", (_, lines) => {
    const all = words(draw([], FIGURE_WIDTHS.laptop)).sort();
    for (const width of [FIGURE_WIDTHS.laptop, FIGURE_WIDTHS.phone]) {
      const scene = draw(lines, width);
      expect(crossedTexts(scene)).toEqual([]);
      expect(words(scene).sort()).toEqual(all);
    }
  });

  it("leaves every number where it was when no line touches one", () => {
    const place = (s: Scene) => texts(s).map((t) => [t.text, t.x, t.y]);
    const between: [Pt, Pt][] = [
      [
        [-8, 7],
        [8, 7],
      ],
    ];
    expect(place(draw(between, FIGURE_WIDTHS.laptop))).toEqual(
      place(draw([], FIGURE_WIDTHS.laptop))
    );
  });

  it("moves a number to the axis's other side rather than past the line", () => {
    // The line runs down through the x-axis close to 6: under the axis, its number would stand past the line.
    const scene = draw(
      [
        [
          [-8, 5],
          [8, -1],
        ],
      ],
      FIGURE_WIDTHS.phone
    );
    const spot = (s: Scene, text: string) =>
      texts(s).find((t) => t.text === text && t.anchor === "middle")!;
    const usual = spot(draw([], FIGURE_WIDTHS.phone), "8");
    expect(spot(scene, "8").y).toBeLessThan(usual.y - 10);
  });

  it("keeps a moved number nearer to its own tick than to the next", () => {
    const scene = draw(
      [
        [
          [-8, -4],
          [8, 3],
        ],
      ],
      FIGURE_WIDTHS.phone
    );
    const usual = texts(draw([], FIGURE_WIDTHS.phone));
    const pitch =
      usual.find((t) => t.text === "4" && t.anchor === "middle")!.x -
      usual.find((t) => t.text === "2" && t.anchor === "middle")!.x;
    for (const t of texts(scene).filter((x) => x.anchor === "middle")) {
      const was = usual.find((u) => u.text === t.text && u.anchor === "middle");
      if (was) expect(Math.abs(t.x - was.x)).toBeLessThan(pitch / 2);
    }
  });
});
