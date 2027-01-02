// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { useChatKeyboard } from "./chatKeyboard";

function Box() {
  const root = useRef<HTMLDivElement>(null);
  useChatKeyboard(root);
  return (
    <div ref={root} data-testid="chat">
      <input aria-label="Message" />
    </div>
  );
}

const keyboard = (height: number, scale = 1) => {
  const seen = Object.assign(new EventTarget(), { height, scale, offsetTop: 0 });
  vi.stubGlobal("visualViewport", seen);
  return (next: number, zoom = 1) =>
    act(() => {
      Object.assign(seen, { height: next, scale: zoom });
      seen.dispatchEvent(new Event("resize"));
    });
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("is as tall as what is seen over the keyboard, only while a message is written", () => {
  vi.stubGlobal("innerHeight", 800);
  const seen = keyboard(800);
  render(<Box />);
  const chat = screen.getByTestId("chat");
  seen(450);
  expect(chat.hasAttribute("data-typing")).toBe(false);
  act(() => screen.getByLabelText("Message").focus());
  expect(chat.hasAttribute("data-typing")).toBe(true);
  expect(chat.style.getPropertyValue("--seen-h")).toBe("450px");
  seen(800);
  expect(chat.hasAttribute("data-typing")).toBe(false);
});

it("takes two fingers' zoom for no keyboard", () => {
  vi.stubGlobal("innerHeight", 800);
  const seen = keyboard(800);
  render(<Box />);
  act(() => screen.getByLabelText("Message").focus());
  seen(400, 2);
  expect(screen.getByTestId("chat").hasAttribute("data-typing")).toBe(false);
});
