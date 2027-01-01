// @vitest-environment jsdom
// The phone's number keys. In Safari a press whose pointerdown is prevented brings no click: every key was dead, and
// no typed answer could be given on an iPhone (Safari's engine, 2027-01-01; tests/quiz-shell/low-keys.spec.ts).
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { KEYS_SLOT_ID, NumericEntry } from "./NumericEntry";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Box() {
  const [value, setValue] = useState("");
  return (
    <>
      <NumericEntry value={value} onChange={setValue} locked={false} verdict={null} />
      <div id={KEYS_SLOT_ID} />
    </>
  );
}

it("a key lets its press go on to a click, and leaves the cursor in the box", async () => {
  const coarse = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal("matchMedia", () => coarse);
  Element.prototype.scrollIntoView ??= () => {};
  render(<Box />);
  const box = screen.getByRole("textbox");
  await act(async () => box.focus());
  const key = screen.getByRole("button", { name: "7" });
  expect(fireEvent.pointerDown(key)).toBe(true);
  expect(fireEvent.mouseDown(key)).toBe(false);
  fireEvent.click(key);
  expect(box).toHaveValue("7");
});
