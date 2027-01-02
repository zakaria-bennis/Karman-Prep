// @vitest-environment jsdom
// The report's table: a press on a heading puts the rows in its order, and what has nothing to show is last.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ordered, ReportTable, type ReportRow } from "./ReportTable";

afterEach(cleanup);

const row = (name: string, n: number | null): ReportRow => ({
  id: name,
  cells: [
    { text: name, by: name },
    { text: n === null ? "" : String(n), by: n },
  ],
});
const ROWS = [row("Ana", 900), row("Ben", null), row("Cal", 1300)];
const names = () => screen.getAllByRole("rowheader").map((x) => x.textContent);

it("puts an empty cell last, whichever way the column goes", () => {
  expect(ordered(ROWS, 1, true).map((r) => r.id)).toEqual(["Cal", "Ana", "Ben"]);
  expect(ordered(ROWS, 1, false).map((r) => r.id)).toEqual(["Ana", "Cal", "Ben"]);
  expect(ROWS.map((r) => r.id)).toEqual(["Ana", "Ben", "Cal"]);
});

it("sorts by the heading pressed, the most first for a number, and says so", () => {
  render(
    <ReportTable columns={[{ label: "Name" }, { label: "Score", number: true }]} rows={ROWS} />
  );
  expect(names()).toEqual(["Ana", "Ben", "Cal"]);
  const score = screen.getByRole("columnheader", { name: /Score/ });
  fireEvent.click(within(score).getByRole("button"));
  expect(names()).toEqual(["Cal", "Ana", "Ben"]);
  expect(score.getAttribute("aria-sort")).toBe("descending");
  fireEvent.click(within(score).getByRole("button"));
  expect(names()).toEqual(["Ana", "Cal", "Ben"]);
});
