// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { openStudy } from "./study";

it("a double tap opens it once, so one Back closes it", () => {
  window.scrollTo = vi.fn();
  const before = window.history.length;
  openStudy("flashcards", "Math");
  openStudy("flashcards", "Math");
  expect(window.history.length).toBe(before + 1);
  openStudy("wordline", "Math");
  expect(window.history.length).toBe(before + 2);
});
