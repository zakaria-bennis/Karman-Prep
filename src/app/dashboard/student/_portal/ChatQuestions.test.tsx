// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Card, QuestionPicker, QuestionView } from "./ChatQuestions";

// An invented question in the stored shape: underline and italic marks and inline math.
const q = {
  skill: "Words in context",
  section: "Reading and Writing" as const,
  from: "Daily 10, Dec 2",
  prompt: "Which choice completes the <u>underlined</u> part, where <i>n</i> is $n^2$?",
  choices: ["<u>one</u>", "two"],
  flagged: false,
};

describe("a question shared in Chat", () => {
  it("draws underline, italics and math as the Mistake Log does, never the raw marks", () => {
    const html = renderToStaticMarkup(<Card q={q} full />);
    expect(html).not.toContain("&lt;u&gt;");
    expect(html).not.toContain("&lt;i&gt;");
    expect(html).not.toContain("$n^2$");
    expect(html).toContain("<u");
    expect(html).toContain("katex");
  });
});

describe("the ways out of a question and of the picker", () => {
  afterEach(cleanup);
  it.each([
    ["a question", (leave: () => void) => <QuestionView q={q} onLeave={leave} />],
    ["the picker", (leave: () => void) => <QuestionPicker onPick={() => {}} onLeave={leave} />],
  ])("closes %s from a screen reader's own Close, which is no Tab stop", (_, page) => {
    const leave = vi.fn();
    // both are drawn at the top of the portal's frame
    const frame = document.body.appendChild(document.createElement("div"));
    frame.className = "kp-shell";
    render(page(leave));
    const close = screen.getByRole("button", { name: "Close" });
    expect(close.tabIndex).toBe(-1);
    fireEvent.click(close);
    expect(leave).toHaveBeenCalledTimes(1);
    frame.remove();
  });
});
