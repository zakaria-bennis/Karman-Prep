// @vitest-environment jsdom
// A card in place of a payment says that nothing was charged, and only after Pay was pressed.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import Unpaid from "./Unpaid";
import { keepRefused } from "./payRefused";

afterEach(cleanup);

it("says so once, after a payment that was stopped", () => {
  render(<Unpaid />);
  expect(screen.queryByText("Nothing was charged.")).toBeNull();
  cleanup();
  keepRefused("$95");
  render(<Unpaid />);
  expect(screen.getByText("Nothing was charged.")).toBeTruthy();
});
