// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { FigureSpec } from "@/lib/figures/engine/spec";
import TableView from "./TableView";

/** The title's own width limit, each time the table was fitted. */
const limits = vi.hoisted(() => [] as (string | undefined)[]);
vi.mock("./table-fit", () => ({
  fitTable: (_: HTMLElement, table: HTMLElement) =>
    void limits.push(table.querySelector<HTMLElement>("[data-table-title]")?.style.maxWidth),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("holds a title to the room there is before the table is fitted, the first time already", () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
  const spec = {
    type: "table",
    title: "A long title that would stand on one line and make its table too wide",
    parts: [{ kind: "table", header: ["Name", "Count"], rows: [["First", "1"]] }],
  } as unknown as FigureSpec;
  render(<TableView spec={spec} />);
  // 300 less the frame's border and the title's side padding
  expect(limits[0]).toBe("266px");
});
