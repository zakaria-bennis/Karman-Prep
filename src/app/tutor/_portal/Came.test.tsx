// @vitest-environment jsdom
// What a tutor reads of a Private session that is over, before and after Zoom's record of it is in.
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Came } from "./Came";

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

it("says that Zoom's record isn't in yet, and later that there is none", () => {
  const { rerender } = render(<Came of={{ status: "scheduled", end: ago(1) }} first="Ada" />);
  expect(screen.getByText("Zoom's record isn't in yet.")).toBeInTheDocument();
  rerender(<Came of={{ status: "completed", end: ago(30) }} first="Ada" />);
  expect(screen.getByText("No record of it.")).toBeInTheDocument();
  rerender(<Came of={{ status: "unclear", end: ago(3) }} first="Ada" />);
  expect(screen.getByText(/^An admin is checking this/)).toBeInTheDocument();
  expect(screen.queryByText(/record/)).toBeNull();
});
