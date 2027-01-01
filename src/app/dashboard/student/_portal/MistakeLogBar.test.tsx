// @vitest-environment jsdom
// The Mistake Log's menus with the keyboard: the arrows go through the choices, Escape closes and comes back.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MistakeLogBar } from "./MistakeLogBar";

afterEach(cleanup);

it("goes through an open menu with the arrow keys, from its button and around the end", () => {
  render(
    <MistakeLogBar
      filter={{ span: "Week", shown: "To fix", sift: { domains: [], modes: [] } }}
      wide
      onFilter={vi.fn()}
    />
  );
  const button = screen.getByRole("button", { name: "To fix" });
  button.focus();
  fireEvent.click(button);
  const key = (name: string) => fireEvent.keyDown(document.activeElement!, { key: name });
  const at = () => document.activeElement?.textContent;
  key("ArrowDown");
  const first = at();
  expect(document.activeElement).not.toBe(button);
  key("ArrowDown");
  expect(at()).toBe("Missed twice");
  key("ArrowUp");
  expect(at()).toBe(first);
  key("ArrowUp");
  key("ArrowDown");
  expect(at()).toBe(first);
  key("Escape");
  expect(document.activeElement).toBe(button);
});
