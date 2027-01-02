// @vitest-environment jsdom
// The second of two quick taps is not a tap on what the first one brought under the finger.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { watchTaps } from "./secondTap";
import { openTrialOffer, closeTrialOffer, useTrialOffer } from "./trial/offerStore";

const tap = (at: number, detail = 1) => ({ clientX: at, clientY: at, detail });
const below = vi.fn();
function Page() {
  const open = useTrialOffer();
  return open ? (
    <button onClick={closeTrialOffer}>veil</button>
  ) : (
    <button onClick={() => (below(), openTrialOffer("lock"))}>Upgrade</button>
  );
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  act(closeTrialOffer);
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("leaves the window open, and hears the next real tap", () => {
  render(<Page />);
  fireEvent.click(screen.getByText("Upgrade"), tap(100));
  fireEvent.click(screen.getByText("veil"), tap(102, 2));
  expect(screen.getByText("veil")).toBeInTheDocument();
  fireEvent.click(screen.getByText("veil"), tap(102));
  // closed by that tap: its own second one does not open it again
  fireEvent.click(screen.getByText("Upgrade"), tap(102, 2));
  expect(below).toHaveBeenCalledTimes(1);
});

it("hears a tap elsewhere, a later one, and a key", () => {
  render(<Page />);
  fireEvent.click(screen.getByText("Upgrade"), tap(100));
  fireEvent.click(screen.getByText("veil"), tap(300));
  expect(screen.getByText("Upgrade")).toBeInTheDocument();
  vi.advanceTimersByTime(1000);
  fireEvent.click(screen.getByText("Upgrade"), tap(300));
  vi.advanceTimersByTime(600);
  fireEvent.click(screen.getByText("veil"), tap(300));
  expect(screen.getByText("Upgrade")).toBeInTheDocument();
  vi.advanceTimersByTime(600);
  fireEvent.click(screen.getByText("Upgrade"), tap(0, 0));
  fireEvent.click(screen.getByText("veil"), tap(0, 0));
  expect(screen.getByText("Upgrade")).toBeInTheDocument();
});

it("any window that a tap takes away has no second tap, and one that stays hears both", () => {
  const off = watchTaps();
  function Asked() {
    const [up, setUp] = useState(true);
    const [n, setN] = useState(0);
    if (!up) return <button onClick={below}>Challenge</button>;
    return (
      <div role="dialog" aria-modal="true">
        <button onClick={() => setN(n + 1)}>More {n}</button>
        <button onClick={() => setUp(false)}>Not now</button>
      </div>
    );
  }
  render(<Asked />);
  fireEvent.click(screen.getByText("More 0"), tap(100));
  fireEvent.click(screen.getByText("More 1"), tap(100, 2));
  expect(screen.getByText("More 2")).toBeInTheDocument();
  vi.advanceTimersByTime(600);
  fireEvent.click(screen.getByText("Not now"), tap(200));
  fireEvent.click(screen.getByText("Challenge"), tap(201, 2));
  expect(below).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Challenge"), tap(201));
  expect(below).toHaveBeenCalledTimes(1);
  off();
});

it("a page that a tap takes away has no second tap either, but the next month's arrow hears every one", () => {
  const off = watchTaps();
  function Pages() {
    const [at, setAt] = useState<"library" | "skills">("library");
    const [month, setMonth] = useState(1);
    return at === "library" ? (
      <button key="to" onClick={() => setAt("skills")}>
        Skills
      </button>
    ) : (
      <>
        <button key="skill" onClick={below}>
          A skill
        </button>
        <button key={month} aria-label="Next month" onClick={() => setMonth(month + 1)}>
          {month}
        </button>
      </>
    );
  }
  render(<Pages />);
  fireEvent.click(screen.getByText("Skills"), tap(100));
  fireEvent.click(screen.getByText("A skill"), tap(101, 2));
  expect(below).not.toHaveBeenCalled();
  for (const detail of [1, 2, 3])
    fireEvent.click(screen.getByRole("button", { name: "Next month" }), tap(300, detail));
  expect(screen.getByText("4")).toBeInTheDocument();
  off();
});

it("the second tap does not put the keyboard in a field of the next page, nor close what the first opened", () => {
  const off = watchTaps();
  function Account() {
    const [at, setAt] = useState("list");
    const [more, setMore] = useState(false);
    return at === "list" ? (
      <>
        <button onClick={() => setAt("profile")}>Profile</button>
        <button aria-expanded={more} onClick={() => setMore(!more)}>
          More
        </button>
      </>
    ) : (
      <input aria-label="First name" />
    );
  }
  render(<Account />);
  const more = screen.getByText("More");
  fireEvent.click(more, tap(300));
  fireEvent.click(more, tap(300, 2));
  expect(more.getAttribute("aria-expanded")).toBe("true");
  vi.advanceTimersByTime(600);
  fireEvent.click(more, tap(300));
  expect(more.getAttribute("aria-expanded")).toBe("false");
  vi.advanceTimersByTime(600);
  fireEvent.click(screen.getByText("Profile"), tap(100));
  // fireEvent answers false for a press that was held back: a browser then leaves the focus where it is
  expect(fireEvent.mouseDown(screen.getByLabelText("First name"), tap(101, 2))).toBe(false);
  vi.advanceTimersByTime(600);
  expect(fireEvent.mouseDown(screen.getByLabelText("First name"), tap(101))).toBe(true);
  off();
});

it("a button that became another one under the finger does not hear the second tap", () => {
  const off = watchTaps();
  const done = vi.fn();
  function Tour() {
    const [n, setN] = useState(1);
    return (
      <button onClick={() => (n < 3 ? setN(n + 1) : done())}>{n < 3 ? "Next" : "Done"}</button>
    );
  }
  render(<Tour />);
  const button = screen.getByRole("button");
  fireEvent.click(button, tap(100));
  fireEvent.click(button, tap(100, 2));
  expect(button.textContent).toBe("Done");
  fireEvent.click(button, tap(100, 3));
  expect(done).not.toHaveBeenCalled();
  vi.advanceTimersByTime(600);
  fireEvent.click(button, tap(100));
  expect(done).toHaveBeenCalledTimes(1);
  off();
});

it("one way back is one step back, though the next page has its own in the same place, or this one still stands", () => {
  const off = watchTaps();
  const back = vi.fn();
  const { rerender } = render(<button aria-label="Back to Skill cards" onClick={back} />);
  const button = screen.getByRole("button");
  fireEvent.click(button, tap(20));
  fireEvent.click(button, tap(20, 2));
  expect(back).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(600);
  fireEvent.click(button, tap(20));
  rerender(<button aria-label="Back to Rewards" onClick={back} />);
  fireEvent.click(button, tap(20, 2));
  expect(back).toHaveBeenCalledTimes(2);
  off();
});
