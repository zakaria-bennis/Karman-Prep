// @vitest-environment jsdom
// Every graph in the lessons, drawn: no label sits on another label, on a dot or off the picture.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PlaneFigure } from "@/lib/lessons/figures";
import { lessonFor } from "@/lib/lessons";
import { SKILLS72 } from "@/lib/skills/ids72";
import { PlaneFig, W } from "./PlaneFig";
import { halfOf } from "./planeLabels";
import s from "./figure.module.css";

afterEach(cleanup);

const GRAPHS = (
  await Promise.all(SKILLS72.map(async (k) => [k.id, (await lessonFor(k.id))?.figure] as const))
).filter((g): g is readonly [string, PlaneFigure] => g[1]?.kind === "plane");

describe("the graphs' labels", () => {
  it("covers every graph", () => expect(GRAPHS.length).toBeGreaterThanOrEqual(15));

  it.each(GRAPHS)("%s: each has a clear spot", (_, fig) => {
    const { container } = render(<PlaneFig fig={fig} />);
    const n = (el: Element, a: string) => Number(el.getAttribute(a));
    const labels = [...container.querySelectorAll(`text.${s.toneText}`)].map((el) => {
      const half = halfOf(el.textContent ?? "");
      const [x, y] = [n(el, "x"), n(el, "y")];
      return { text: el.textContent, box: [x - half, y - 10, x + half, y + 1] };
    });
    const dots = [...container.querySelectorAll("circle")].map((el) => [n(el, "cx"), n(el, "cy")]);
    expect(labels).toHaveLength(fig.draw.filter((d) => "label" in d && d.label).length);
    labels.forEach(({ text, box: a }, i) => {
      expect(a[0], `${text} runs off the left`).toBeGreaterThanOrEqual(0);
      expect(a[2], `${text} runs off the right`).toBeLessThanOrEqual(W);
      for (const { text: other, box: b } of labels.slice(i + 1))
        expect(
          a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3],
          `${text} on top of ${other}`
        ).toBe(false);
      for (const [x, y] of dots)
        expect(x > a[0] && x < a[2] && y > a[1] && y < a[3], `${text} on a dot`).toBe(false);
    });
  });
});

it("an equation with no clear spot stands under the picture", async () => {
  const { default: lesson } = await import("@/lib/lessons/skills/m-graphs-of-quadratics");
  const { container } = render(<PlaneFig fig={lesson.figure as never} />);
  const words = [...container.querySelectorAll("text")].find((t) =>
    t.textContent?.startsWith("y = (x")
  )!;
  expect(Number(words.getAttribute("y"))).toBeGreaterThan(240);
});
