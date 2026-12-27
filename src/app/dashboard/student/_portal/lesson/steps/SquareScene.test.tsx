// @vitest-environment jsdom
// The square that grows from its corner (Scaling shapes), and the marks the lessons share with the quiz.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SolidFig } from "../figures/GeometryFigs";
import { PlaneFig } from "../figures/PlaneFig";
import { LessonText } from "../LessonText";
import { PlaneScene } from "./PlaneScene";

vi.mock("./kit", () => ({ useSprings: () => ({ still: true, slide: {}, pop: {} }) }));
afterEach(cleanup);

it("stays a square, says its area, and is right at the right side", () => {
  const rest = vi.fn();
  const scene = {
    kind: "point" as const,
    x: [0, 9] as [number, number],
    y: [0, 9] as [number, number],
    from: [4, 4] as [number, number],
    to: [[6, 6]] as [number, number][],
    square: true,
  };
  render(<PlaneScene scene={scene} done={false} onRest={rest} />);
  const corner = screen.getByRole("slider", { name: "The corner of the square" });
  expect(corner.getAttribute("aria-valuetext")).toBe("side 4, area 16");
  fireEvent.keyDown(corner, { key: "ArrowUp" });
  expect(corner.getAttribute("aria-valuetext")).toBe("side 5, area 25");
  expect(rest).toHaveBeenLastCalledWith(false);
  fireEvent.keyDown(corner, { key: "ArrowRight" });
  expect(corner.getAttribute("aria-valuetext")).toBe("side 6, area 36");
  expect(rest).toHaveBeenLastCalledWith(true);
});

it("draws a part of the graph whole, and a help line dashed", () => {
  const line = (solid?: boolean) =>
    render(<PlaneFig fig={{ kind: "plane", draw: [{ segment: [0, 0, 3, 3], solid }] }} />)
      .container.querySelector("line[data-draw]")!
      .getAttribute("class");
  expect(String(line(true))).not.toEqual(String(line()));
});

it("cuts a cube into the small ones it holds", () => {
  const paths = (cut?: number) =>
    render(<SolidFig fig={{ kind: "solid", shape: "cube", cut }} />).container.querySelectorAll(
      "path"
    ).length;
  expect(paths(2)).toBe(paths() + 1);
});

it("sets the minus sign in |-5| against its number, as the quiz does", () => {
  const { container } = render(<LessonText text="$|-5| = 5$" />);
  expect(container.querySelector("annotation")?.textContent).toContain("|{-}5|");
});
