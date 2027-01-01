// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChallengeResults, MultiplierRoll } from "./ChallengeResults";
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

it("says in words which pick was theirs and which was right, and what the multiplier is", () => {
  const pick = (label: string, over = {}) => ({
    label,
    percent: 25,
    right: false,
    mine: false,
    ...over,
  });
  const crowd = {
    rightPercent: 40,
    averageSeconds: 60,
    picks: [pick("A", { right: true }), pick("B"), pick("C"), pick("D", { mine: true })],
  };
  const { container } = render(
    <>
      <ChallengeResults results={[{ ...results[0], ok: false, crowd }]} onLeave={() => {}} />
      <MultiplierRoll before={1.1} after={1.15} />
    </>
  );
  const said = [...container.querySelectorAll("ul li")].map(
    (li) => li.querySelector(".sr-only")?.textContent ?? ""
  );
  expect(said).toEqual(["right answer", "", "", "your answer"]);
  expect(container.textContent).toContain("Coins multiplier ×1.15");
});
