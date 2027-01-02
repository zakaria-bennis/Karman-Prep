// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Seg } from "./Seg";

afterEach(cleanup);
const options = [
  { id: "week", name: "Week" },
  { id: "month", name: "Month", disabled: true },
  { id: "all", name: "All", count: 3 },
] as const;
const draw = (value: "week" | "month" | "all") => {
  const onChange = vi.fn();
  render(<Seg label="View" options={options} value={value} onChange={onChange} />);
  return onChange;
};

it("is one Tab stop, on the chosen one", () => {
  draw("all");
  expect(screen.getAllByRole("radio").map((r) => r.tabIndex)).toEqual([-1, -1, 0]);
  expect(screen.getByRole("radio", { name: "All, 3" }).getAttribute("aria-checked")).toBe("true");
});
it("says a new choice once, and nothing for the chosen one", () => {
  const change = draw("week");
  fireEvent.click(screen.getByRole("radio", { name: "Week" }));
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("radio", { name: "All, 3" }));
  expect(change).toHaveBeenCalledExactlyOnceWith("all");
});
it("moves with the arrow keys, past one that cannot be chosen, and round the end", () => {
  const change = draw("week");
  const group = screen.getByRole("radiogroup", { name: "View" });
  fireEvent.keyDown(group, { key: "ArrowRight" });
  fireEvent.keyDown(group, { key: "ArrowLeft" });
  expect(change.mock.calls).toEqual([["all"], ["all"]]);
});
