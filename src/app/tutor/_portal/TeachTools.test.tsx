// @vitest-environment jsdom
// The quiz's tools on the tutor's Mistakes screen (founder, 2026-12-29): the calculator on Math only, one tool
// at a time, Esc puts it away, and each question keeps its own picks.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import type { Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import type { StudentQuizQuestion } from "@/types/quiz";

vi.mock("./quizQuestionOf", () => ({
  quizQuestionOf: (a: Asked) =>
    ({
      id: a.id,
      subject: a.id.startsWith("math") ? "math" : "reading_writing",
      answer_format: "multiple_choice",
      answer_choices: [],
    }) as unknown as StudentQuizQuestion,
}));

import { ToolButtons, ToolTray, useTeachTools } from "./TeachTools";

const asked = (id: string) => ({ id }) as unknown as Asked;
const QUESTIONS = { math: asked("math-1"), reading: asked("rw-1") };

function Screen() {
  const [on, setOn] = useState<keyof typeof QUESTIONS>("math");
  const tools = useTeachTools(QUESTIONS[on], "tutor:s:review", false);
  return (
    <>
      <button onClick={() => setOn(on === "math" ? "reading" : "math")}>Other</button>
      <ToolButtons tools={tools} place={null} />
      <ToolTray tools={tools} />
      <button onClick={() => tools.state.act({ type: "answer", value: "B" })}>Pick B</button>
      <output aria-label="Picked">{tools.state.ws?.answer ?? "none"}</output>
    </>
  );
}
const tool = (name: string) =>
  within(screen.getByRole("toolbar", { name: "Tools" })).getByRole("button", { name });

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the tools a tutor teaches with", () => {
  it("are the calculator, the highlighter and the pencil, the calculator on Math only", () => {
    render(<Screen />);
    expect(tool("Highlight")).toBeInTheDocument();
    expect(tool("Pencil")).toBeInTheDocument();
    expect(document.querySelector("[data-calculator-trigger]")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Other"));
    expect(tool("Pencil")).toBeInTheDocument();
    expect(document.querySelector("[data-calculator-trigger]")).toBeNull();
  });

  it("are in hand one at a time, and Esc puts the one in hand away", () => {
    render(<Screen />);
    fireEvent.click(tool("Pencil"));
    expect(screen.getByRole("toolbar", { name: "Pencil tools" })).toBeInTheDocument();
    fireEvent.click(tool("Highlight"));
    expect(tool("Pencil")).toHaveAttribute("aria-pressed", "false");
    expect(tool("Highlight")).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("toolbar", { name: "Pencil tools" })).toBeNull();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(tool("Highlight")).toHaveAttribute("aria-pressed", "false");
  });

  it("leave each question its own picks", () => {
    render(<Screen />);
    fireEvent.click(screen.getByText("Pick B"));
    expect(screen.getByLabelText("Picked")).toHaveTextContent("B");
    fireEvent.click(screen.getByText("Other"));
    expect(screen.getByLabelText("Picked")).toHaveTextContent("none");
    fireEvent.click(screen.getByText("Other"));
    expect(screen.getByLabelText("Picked")).toHaveTextContent("B");
  });
});
