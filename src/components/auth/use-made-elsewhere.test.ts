// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useMadeElsewhere } from "./use-made-elsewhere";

let root: HTMLElement;
const show = (html: string, ms = 0) =>
  act(async () => {
    root.innerHTML = html;
    await vi.advanceTimersByTimeAsync(ms);
  });
const field = (cls = "", more = "") =>
  `<div class="cl-otpCodeField ${cls}"><input autocomplete="one-time-code" />${more}</div>`;
beforeEach(() => {
  vi.useFakeTimers();
  root = document.createElement("div");
  document.body.append(root);
});
afterEach(() => {
  cleanup();
  root.remove();
  vi.useRealTimers();
});
const watch = () => {
  const within = { current: root };
  return renderHook(() => useMadeElsewhere(within, true)).result;
};

it("offers the way in when a code is emptied without a word, or Clerk says it is over", async () => {
  const made = watch();
  await show(field());
  const box = root.querySelector(".cl-otpCodeField")!;
  await act(async () => void box.classList.add("cl-loading"));
  await act(async () => void box.classList.remove("cl-loading"));
  await act(() => vi.advanceTimersByTimeAsync(2100));
  expect(made.current).toBe(true);
  await show("<p>Another step</p>");
  expect(made.current).toBe(false);
  await show(`${field()}<p class="cl-alert">This verification has already been verified.</p>`);
  expect(made.current).toBe(true);
});
it("a wrong code, and one that goes through, are left to Clerk", async () => {
  const made = watch();
  await show(field());
  let box = root.querySelector(".cl-otpCodeField")!;
  await act(async () => void box.classList.add("cl-loading"));
  await act(async () => {
    box.classList.remove("cl-loading");
    box.insertAdjacentHTML("beforeend", '<p class="cl-otpCodeFieldErrorText">Incorrect code</p>');
  });
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(made.current).toBe(false);
  await show(field());
  box = root.querySelector(".cl-otpCodeField")!;
  box.querySelector("input")!.value = "123456";
  await act(async () => void box.classList.add("cl-loading"));
  await act(async () => void box.classList.remove("cl-loading"));
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(made.current).toBe(false);
});
