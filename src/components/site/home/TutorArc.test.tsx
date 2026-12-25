// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import TutorArc from "./TutorArc";

const tutors = [
  { src: "/made-up-1.webp", name: "Made-up One" },
  { src: "/made-up-2.webp", name: "Made-up Two", line: "Made-up line" },
  { src: "/made-up-3.webp", name: "Made-up Three" },
];
/** The name at the top of the wheel when nothing holds it (reduced motion: the wheel stands still). */
const TOP = "Made-up Two";

beforeEach(() => {
  vi.restoreAllMocks();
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
const photo = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
/** A tap on a real touch screen: the finger "leaves" before the click counts, and nothing is focused. */
const tap = (el: HTMLElement) => {
  fireEvent.pointerEnter(el, { pointerType: "touch" });
  fireEvent.pointerLeave(el, { pointerType: "touch" });
  fireEvent.click(el);
};
/** Says whether focus came from the keyboard, as `:focus-visible` would in a browser. */
const focusFromKeys = (keys: boolean) => {
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, q: string) {
    return q === ":focus-visible" ? keys : matches.call(this, q);
  });
};

it("reads each tutor's name, and the line under it, to a screen reader", () => {
  render(<TutorArc tutors={tutors} />);
  expect(screen.getByRole("button", { name: "Made-up Two, Made-up line" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Made-up One" })).toBeTruthy();
  // the second copy of each photo on the wheel is hidden from it
  expect(screen.getAllByRole("button")).toHaveLength(3);
});

it("pins a tapped photo, and a second tap lets the wheel go", async () => {
  const { container } = render(<TutorArc tutors={tutors} />);
  await frames();
  expect(title(container)).toBe(TOP);
  const three = photo("Made-up Three");
  tap(three);
  await frames();
  expect(three).toHaveAttribute("aria-pressed", "true");
  expect(title(container)).toBe("Made-up Three");
  tap(three);
  await frames();
  expect(three).toHaveAttribute("aria-pressed", "false");
  expect(title(container)).toBe(TOP);
});

it("moves the pin to another tapped photo", async () => {
  const { container } = render(<TutorArc tutors={tutors} />);
  tap(photo("Made-up Three"));
  tap(photo("Made-up One"));
  await frames();
  expect(photo("Made-up Three")).toHaveAttribute("aria-pressed", "false");
  expect(photo("Made-up One")).toHaveAttribute("aria-pressed", "true");
  expect(title(container)).toBe("Made-up One");
});

it("lets go of a pin on a press outside the arc, but not on a press inside it", async () => {
  const { container } = render(
    <>
      <TutorArc tutors={tutors} />
      <p>Made-up text below</p>
    </>
  );
  tap(photo("Made-up Three"));
  fireEvent.pointerDown(container.querySelector(".arc")!);
  await frames();
  expect(title(container)).toBe("Made-up Three");
  fireEvent.pointerDown(screen.getByText("Made-up text below"));
  await frames();
  expect(photo("Made-up Three")).toHaveAttribute("aria-pressed", "false");
  expect(title(container)).toBe(TOP);
});

it("a mouse holds while pointing; a click focus does not keep holding once it leaves", async () => {
  focusFromKeys(false);
  const { container } = render(<TutorArc tutors={tutors} />);
  const three = photo("Made-up Three");
  // pin and un-pin with the mouse: the browser focuses the button on the first click
  fireEvent.pointerEnter(three, { pointerType: "mouse" });
  fireEvent.click(three);
  fireEvent.focus(three);
  fireEvent.click(three);
  await frames();
  expect(three).toHaveAttribute("aria-pressed", "false");
  expect(title(container)).toBe("Made-up Three"); // still pointed at
  fireEvent.pointerLeave(three, { pointerType: "mouse" });
  await frames();
  expect(title(container)).toBe(TOP);
});

it("pins from the keyboard, keeps the pin after focus leaves, and lets go on Escape", async () => {
  focusFromKeys(true);
  const { container } = render(<TutorArc tutors={tutors} />);
  const one = photo("Made-up One");
  fireEvent.focus(one);
  fireEvent.click(one); // Enter on a button
  fireEvent.blur(one);
  await frames();
  expect(title(container)).toBe("Made-up One");
  fireEvent.focus(one);
  fireEvent.keyDown(one, { key: "Escape" });
  fireEvent.blur(one);
  await frames();
  expect(one).toHaveAttribute("aria-pressed", "false");
  expect(title(container)).toBe(TOP);
});
