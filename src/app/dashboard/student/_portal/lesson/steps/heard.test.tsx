// @vitest-environment jsdom
// What a student who uses the keyboard or listens meets in the steps of several parts (round 9).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Build } from "./Build";
import { Sort } from "./Sort";
import { Work } from "./Work";

afterEach(cleanup);
Element.prototype.scrollIntoView = () => {};
const on = { right: vi.fn(), wrong: vi.fn(), say: vi.fn() };
const press = (el: HTMLElement) => {
  el.focus();
  fireEvent.click(el);
};

it("a piece laid hands the keyboard to the next piece in the tray", () => {
  render(
    <Build
      {...on}
      step={{
        do: "build",
        say: "",
        why: "",
        ask: "",
        tiles: ["one", "two", "three"],
        use: 3,
        no: "",
      }}
    />
  );
  const tray = screen.getByRole("group", { name: "Pieces" });
  press(within(tray).getByRole("button", { name: "one" }));
  expect(tray.contains(document.activeElement)).toBe(true);
  press(within(tray).getByRole("button", { name: "two" }));
  expect(document.activeElement).toBe(within(tray).getByRole("button", { name: "three" }));
});

it("a line done hands it to the next line's first answer, and a miss takes the Right away", () => {
  render(
    <Work
      {...on}
      step={{
        do: "work",
        say: "",
        why: "",
        text: "",
        lines: [
          { say: "First", show: "good", wrong: ["bad"], no: ["No."] },
          { say: "Second", show: "fine", wrong: ["poor"], no: ["No."] },
        ],
      }}
    />
  );
  press(screen.getByRole("button", { name: "good" }));
  const next = screen.getByRole("group", { name: "The next line" });
  expect(document.activeElement).toBe(within(next).getAllByRole("button")[0]);
  expect(screen.getByRole("status")).toHaveTextContent("Right. Next: Second");
  press(screen.getByRole("button", { name: "poor" }));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("a card put wrong takes the last card's Right away", async () => {
  const no = "No.";
  render(
    <Sort
      {...on}
      step={{
        do: "sort",
        say: "",
        why: "",
        bins: ["Left", "Right side"],
        cards: [0, 1, 0, 1].map((bin, i) => ({ text: `card ${bin} ${i}`, bin: bin as 0 | 1, no })),
      }}
    />
  );
  const side = () =>
    Number(
      screen
        .getAllByText(/^card \d \d$/)
        .at(-1)!
        .textContent!.split(" ")[1]
    );
  const put = (k: number) => fireEvent.keyDown(window, { key: k ? "ArrowRight" : "ArrowLeft" });
  put(side());
  await screen.findByText(/Right\. Next/);
  const at = screen.getByRole("status").textContent!.match(/card (\d)/)![1];
  put(at === "0" ? 1 : 0);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("a piece laid is said, and so is an answer that fell out", () => {
  vi.useFakeTimers();
  const step = {
    do: "build" as const,
    say: "",
    why: "",
    ask: "",
    tiles: ["one", "two"],
    use: 2,
    no: "",
  };
  render(<Build {...on} step={step} />);
  const tray = screen.getByRole("group", { name: "Pieces" });
  press(within(tray).getByRole("button", { name: "two" }));
  expect(screen.getByRole("status").textContent).toBe("1 of 2 placed");
  press(within(tray).getByRole("button", { name: "one" }));
  act(() => void vi.advanceTimersByTime(3000));
  expect(screen.getByRole("status").textContent).toBe("Your answer is empty again");
  vi.useRealTimers();
});
