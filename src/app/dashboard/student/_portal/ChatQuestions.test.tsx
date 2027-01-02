// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/portal/sittings-actions", () => ({}));
import type { PortalData } from "@/lib/portal/data";
import { Card, QuestionPicker, QuestionView } from "./ChatQuestions";
import { UNREAD_WORDS } from "./DidntLoad";
import { PortalDataProvider } from "./portalData";
import { STUDENTS } from "./progressData";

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

describe("the picker when the student's past work", () => {
  afterEach(cleanup);
  const picker = async (failed: boolean) => {
    const data = {
      student: { ...Object.values(STUDENTS)[0], sittings: undefined },
      sittingsLater: Promise.resolve({ sittings: [], failed }),
    } as unknown as PortalData;
    await act(
      async () =>
        void render(
          <PortalDataProvider data={data}>
            <QuestionPicker onPick={() => {}} onLeave={() => {}} />
          </PortalDataProvider>
        )
    );
  };
  it.each([
    ["could not be read, says so", true, UNREAD_WORDS],
    ["is empty, says there are none", false, "No bookmarked or flagged questions yet"],
  ])("%s", async (_, failed, words) => {
    const frame = document.body.appendChild(document.createElement("div"));
    frame.className = "kp-shell";
    await picker(failed);
    expect(await screen.findByText(words)).toBeTruthy();
    frame.remove();
  });
});

describe("the ways out of a question and of the picker", () => {
  afterEach(cleanup);
  it.each([
    ["a question", (leave: () => void) => <QuestionView q={q} onLeave={leave} />],
    ["the picker", (leave: () => void) => <QuestionPicker onPick={() => {}} onLeave={leave} />],
  ])("closes %s from a Close that can be seen and reached by Tab", (_, page) => {
    const leave = vi.fn();
    // both are drawn at the top of the portal's frame
    const frame = document.body.appendChild(document.createElement("div"));
    frame.className = "kp-shell";
    render(page(leave));
    const close = screen.getByRole("button", { name: "Close" });
    expect(close.tabIndex).toBe(0);
    expect(close.querySelector("svg")).toBeTruthy();
    fireEvent.click(close);
    expect(leave).toHaveBeenCalledTimes(1);
    frame.remove();
  });
});
