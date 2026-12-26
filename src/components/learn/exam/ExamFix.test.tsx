// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ExamFix } from "./ExamFix";

afterEach(cleanup);

it("asks ten at most, and starts when it is pressed", () => {
  const onFix = vi.fn();
  render(<ExamFix left={14} onFix={onFix} />);
  expect(screen.getByText("10 questions, 15 min")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^Fix what cost you the most points/ }));
  expect(onFix).toHaveBeenCalledOnce();
});

it("counts what is left", () => {
  render(<ExamFix left={1} onFix={vi.fn()} />);
  expect(screen.getByText("1 question, 5 min")).toBeTruthy();
});

it("says so when every one is fixed, with nothing to press", () => {
  render(<ExamFix left={0} onFix={vi.fn()} />);
  expect(screen.getByText("You fixed every question you missed")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("still starts when the count could not be read, and claims no number", () => {
  render(<ExamFix left={null} onFix={vi.fn()} />);
  expect(screen.getByRole("button", { name: "Fix what cost you the most points" })).toBeTruthy();
  expect(screen.queryByText(/question/)).toBeNull();
});
