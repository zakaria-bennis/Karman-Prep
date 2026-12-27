// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FREE_TEST } from "@/lib/marketing/free-test-copy";
import type { FreeQuizProps } from "./FreeQuiz";

const m = vi.hoisted(() => ({ track: vi.fn(), fail: false }));
vi.mock("@/lib/analytics/client", () => ({ track: m.track }));
vi.mock("./FreeQuiz", () => ({
  get default() {
    if (m.fail) throw new Error("offline");
    return ({ picked, answered, onAnswer, onExit }: FreeQuizProps) => (
      <div role="dialog">
        <p>{`picked ${picked}, answered ${answered}`}</p>
        <button onClick={() => onAnswer(picked)}>Submit</button>
        <button onClick={onExit}>Exit</button>
      </div>
    );
  },
}));

import TryQuestion from "./TryQuestion";

const choice = (letter: string) =>
  screen.getAllByRole("listitem")["ABCD".indexOf(letter)].querySelector("button")!;

beforeEach(() => {
  m.track.mockClear();
  m.fail = false;
  window.history.replaceState(null, "", "/free-practice-test");
});

describe("the question on the free test page", () => {
  it("is in the page with its table and four answers", () => {
    render(<TryQuestion />);
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(document.body.textContent).toContain("g(x) = f(x) − 4x");
  });

  it("opens the quiz with the tapped answer picked, then marks it on the page after Back", async () => {
    render(<TryQuestion />);
    fireEvent.click(choice("A"));
    expect(await screen.findByText("picked A, answered null")).toBeTruthy();
    expect(window.location.hash).toBe("#question");
    fireEvent.click(screen.getByText("Submit"));
    expect(m.track).toHaveBeenCalledWith("form_step", {
      form: "free_test",
      step: "answer",
      kind: "choice",
      value: "wrong",
    });
    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(choice("A").dataset.mark).toBe("wrong");
    expect(choice("C").dataset.mark).toBe("right");
    // another tap opens the explanation of the answer that was given, never a second try
    fireEvent.click(choice("B"));
    expect(await screen.findByText("picked A, answered A")).toBeTruthy();
  });

  it("says so when the quiz cannot be fetched", async () => {
    m.fail = true;
    render(<TryQuestion />);
    fireEvent.click(choice("A"));
    expect((await screen.findByRole("alert")).textContent).toBe(FREE_TEST.failed);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
