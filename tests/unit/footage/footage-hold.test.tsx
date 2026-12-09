// @vitest-environment jsdom
// The filmed descent's resting stage (components/footage/Footage.tsx): it marks itself as a backdrop, holds
// its drift while the page is pinched bigger or something lies in front of it, and lets go of all of that
// when it leaves the page.
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Footage from "@/components/footage/Footage";
import { behind, cover, show } from "@/lib/flight/hold";

const still = () => false;

function stage(container: HTMLElement) {
  const el = container.querySelector<HTMLElement>("[data-backdrop]");
  if (!el) throw new Error("no stage");
  return el;
}

function pinch(width: number) {
  const view = new EventTarget();
  Object.assign(view, { width, scale: 383 / width });
  Object.defineProperty(window, "visualViewport", { value: view, configurable: true });
  Object.defineProperty(document.documentElement, "clientWidth", {
    value: 383,
    configurable: true,
  });
  return view;
}

afterEach(() => {
  Object.defineProperty(window, "visualViewport", { value: undefined, configurable: true });
});

describe("the resting stage", () => {
  it("is marked as a backdrop, so the exam's ending keeps it in view", () => {
    const { container } = render(
      <Footage mode="portal" stay="rest" isStill={still} stillEvent="x" />
    );
    expect(stage(container)).toBeInTheDocument();
  });

  it("stops while the page is pinched bigger, and moves again at its own size", () => {
    const view = pinch(383);
    const { container } = render(
      <Footage mode="dark" stay="rest" isStill={still} stillEvent="x" />
    );
    expect(stage(container)).not.toHaveAttribute("data-zoomed");
    act(() => {
      Object.assign(view, { width: 120 });
      view.dispatchEvent(new Event("resize"));
    });
    expect(stage(container)).toHaveAttribute("data-zoomed");
    act(() => {
      Object.assign(view, { width: 383 });
      view.dispatchEvent(new Event("resize"));
    });
    expect(stage(container)).not.toHaveAttribute("data-zoomed");
  });

  it("holds while a full-screen picture covers it", () => {
    const { container } = render(
      <Footage mode="dark" stay="rest" isStill={still} stillEvent="x" />
    );
    let gone = () => {};
    act(() => {
      gone = cover();
    });
    expect(stage(container)).toHaveAttribute("data-held");
    act(() => gone());
    expect(stage(container)).not.toHaveAttribute("data-held");
  });

  it("holds the page's stage under a quiz's stage, and a quiz's stage under a start page's window", () => {
    const page = render(<Footage mode="dark" stay="rest" isStill={still} stillEvent="x" />);
    const quiz = render(
      <Footage mode="dark" stay="rest" isStill={still} stillEvent="x" layer="front" />
    );
    expect(stage(page.container)).toHaveAttribute("data-held");
    expect(stage(quiz.container)).not.toHaveAttribute("data-held");
    let gone = () => {};
    act(() => {
      gone = show({}, "small");
    });
    expect(stage(quiz.container)).toHaveAttribute("data-held");
    act(() => gone());
    expect(stage(quiz.container)).not.toHaveAttribute("data-held");
    quiz.unmount();
    page.unmount();
  });

  it("lets go when it leaves: a quiz's stage no longer holds the page behind it", () => {
    const quiz = render(
      <Footage mode="dark" stay="rest" isStill={still} stillEvent="x" layer="front" />
    );
    expect(behind("page")).toBe(true);
    quiz.unmount();
    expect(behind("page")).toBe(false);
  });
});
