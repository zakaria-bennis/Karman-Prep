// @vitest-environment jsdom
// The report box on a generated question: Escape closes it and nothing behind it, the keyboard is never lost, and the
// box takes its colors from the words around it. The report itself is a mock.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

const { report, back } = vi.hoisted(() => ({ report: vi.fn(), back: vi.fn() }));
vi.mock("@/app/admin/generated/actions", () => ({
  reportGenerated: report,
  putBackGenerated: back,
}));
import GeneratedMark from "./GeneratedMark";

beforeEach(() => {
  report.mockReset();
  window.sessionStorage.clear();
});
const opened = async () => {
  const user = userEvent.setup();
  render(<GeneratedMark questionId="q1" />);
  await user.click(screen.getByRole("button", { name: "Report" }));
  expect(screen.getByLabelText("What is wrong?")).toHaveFocus();
  return user;
};

it("closes on Escape, not the screen behind it, and the keyboard is on Report again", async () => {
  const behind = vi.fn();
  window.addEventListener("keydown", behind);
  const user = await opened();
  await user.keyboard("{Escape}");
  window.removeEventListener("keydown", behind);
  expect(screen.queryByLabelText("What is wrong?")).toBeNull();
  expect(screen.getByRole("button", { name: "Report" })).toHaveFocus();
  expect(behind).not.toHaveBeenCalled();
});

it("keeps the box and the words when the report failed, and lands on the answer when it went", async () => {
  report.mockResolvedValueOnce({ ok: false, error: "The report could not be saved." });
  const user = await opened();
  await user.keyboard("Two right answers{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be saved");
  expect(screen.getByLabelText("What is wrong?")).toHaveValue("Two right answers");
  report.mockResolvedValueOnce({ ok: true });
  await user.keyboard("{Enter}");
  expect(await screen.findByRole("status")).toHaveFocus();
});

it("keeps what was typed for its own question", async () => {
  const user = await opened();
  await user.keyboard("Two right answers");
  cleanup();
  render(<GeneratedMark questionId="q2" />);
  await user.click(screen.getByRole("button", { name: "Report" }));
  expect(screen.getByLabelText("What is wrong?")).toHaveValue("");
  cleanup();
  await opened();
  expect(screen.getByLabelText("What is wrong?")).toHaveValue("Two right answers");
});

it("draws the box from the color around it, and shows where the keyboard is", () => {
  const css = readFileSync(join(__dirname, "GeneratedMark.module.css"), "utf8");
  const box = /\.input \{([^}]*)\}/.exec(css)![1].replace(/\/\*.*?\*\//g, "");
  expect(box).toContain("color: inherit");
  expect(box).not.toMatch(/#[0-9a-f]{3}/i);
  expect(css).toMatch(/\.input:focus-visible \{[^}]*outline: 2px/);
});

it("says what pulling it out did, and Undo takes it back", async () => {
  const undo = { reportId: "r1", was: { import_status: "ok", publish_status: "publish_ready" } };
  report.mockResolvedValue({ ok: true, undo });
  back.mockResolvedValueOnce({ ok: false, error: "It could not be put back." });
  back.mockResolvedValue({ ok: true });
  const user = await opened();
  await user.keyboard("Two right answers{Enter}");
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Pulled out. No student gets it. It is on Reports."
  );
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("It could not be put back.");
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(back).toHaveBeenLastCalledWith({ questionId: "q1", undo });
  expect(await screen.findByRole("button", { name: "Report" })).toHaveFocus();
});
