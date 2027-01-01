// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { spanFor } from "./ProgressGraph";
import { Spans } from "./ProgressSpans";

afterEach(cleanup);
const draw = (history: number) =>
  render(<Spans id="t" history={history} span={spanFor(null, history)} onPick={() => {}} />);

it("offers no choice of one on a first day, and the two there are on the second", () => {
  draw(0);
  expect(screen.queryByRole("button")).toBeNull();
  cleanup();
  draw(1);
  expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["1D", "All"]);
});
