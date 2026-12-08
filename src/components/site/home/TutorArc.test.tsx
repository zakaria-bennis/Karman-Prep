// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import TutorArc from "./TutorArc";

const kinds: [string, string][] = [
  ["Made-up kind one", "First made-up line."],
  ["Made-up kind two", "Second made-up line."],
  ["Made-up kind three", "Third made-up line."],
];
const photos = [
  { src: "", kind: 0 },
  { src: "", kind: 1 },
  { src: "", kind: 2 },
];

beforeEach(() => {
  // reduced motion: the wheel stands still, so the title shows the held photo or the one at the top
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  for (const name of ["IntersectionObserver", "ResizeObserver"])
    vi.stubGlobal(
      name,
      class {
        observe() {}
        disconnect() {}
      }
    );
});

/** Lets the wheel draw a few frames. */
const frames = () => act(() => new Promise((r) => setTimeout(r, 80)));
const title = (c: HTMLElement) => c.querySelector(".arc-title b")?.textContent;
const photo = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}\\.`) });

it("reads each photo's kind and its line to a screen reader", () => {
  render(<TutorArc photos={photos} kinds={kinds} />);
  expect(
    screen.getByRole("button", { name: "Made-up kind two. Second made-up line." })
  ).toBeTruthy();
  // the second copy of each photo on the wheel is hidden from it
  expect(screen.getAllByRole("button")).toHaveLength(3);
});

it("holds a photo while it is pointed at, and lets go when the pointer leaves", async () => {
  const { container } = render(<TutorArc photos={photos} kinds={kinds} />);
  await frames();
  const first = title(container);
  expect(first).not.toBe("Made-up kind three");
  fireEvent.pointerEnter(photo("Made-up kind three"));
  await frames();
  expect(title(container)).toBe("Made-up kind three");
  fireEvent.pointerLeave(photo("Made-up kind three"));
  await frames();
  expect(title(container)).toBe(first);
});

it("pins a tapped photo after the finger lifts, until it is tapped again", async () => {
  const { container } = render(<TutorArc photos={photos} kinds={kinds} />);
  await frames();
  const first = title(container);
  expect(first).not.toBe("Made-up kind three");
  const three = photo("Made-up kind three");
  // a tap on a phone: the pointer enters, presses, and leaves as the finger lifts
  fireEvent.pointerEnter(three);
  fireEvent.click(three);
  fireEvent.pointerLeave(three);
  await frames();
  expect(three).toHaveAttribute("aria-pressed", "true");
  expect(title(container)).toBe("Made-up kind three");
  fireEvent.pointerEnter(three);
  fireEvent.click(three);
  fireEvent.pointerLeave(three);
  await frames();
  expect(three).toHaveAttribute("aria-pressed", "false");
  expect(title(container)).toBe(first);
});

it("moves the pin to another photo pressed from the keyboard, and keeps it after focus leaves", async () => {
  const { container } = render(<TutorArc photos={photos} kinds={kinds} />);
  const two = photo("Made-up kind two");
  const one = photo("Made-up kind one");
  fireEvent.focus(two);
  fireEvent.click(two); // Enter on a button
  fireEvent.blur(two);
  fireEvent.focus(one);
  fireEvent.click(one);
  fireEvent.blur(one);
  await frames();
  expect(two).toHaveAttribute("aria-pressed", "false");
  expect(one).toHaveAttribute("aria-pressed", "true");
  expect(title(container)).toBe("Made-up kind one");
});
