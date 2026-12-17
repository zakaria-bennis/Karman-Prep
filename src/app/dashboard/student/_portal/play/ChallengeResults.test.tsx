// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChallengeResults } from "./ChallengeResults";
import type { ChallengeResultView } from "./end-view";

vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));

afterEach(cleanup);

const results: ChallengeResultView[] = [{ subject: "Math", ok: true, seconds: 40, crowd: null }];

describe("the challenge ending's Escape", () => {
  it("leaves the ending when nothing sits over it", () => {
    const onLeave = vi.fn();
    render(<ChallengeResults results={results} onLeave={onLeave} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it("stays while Review is open over it", () => {
    const onLeave = vi.fn();
    const { rerender } = render(<ChallengeResults results={results} onLeave={onLeave} paused />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onLeave).not.toHaveBeenCalled();
    // Review closed: Escape leaves again
    rerender(<ChallengeResults results={results} onLeave={onLeave} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it("stays when another handler already took the key", () => {
    const onLeave = vi.fn();
    render(<ChallengeResults results={results} onLeave={onLeave} />);
    const e = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    e.preventDefault();
    window.dispatchEvent(e);
    expect(onLeave).not.toHaveBeenCalled();
  });
});
