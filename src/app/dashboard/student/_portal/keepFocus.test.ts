// @vitest-environment jsdom
// The keyboard's place: Tab stays in a window over the page, and a focus that fell on nothing goes to the heading.
import { afterEach, beforeEach, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { catchFocus, keepTab, useKeepFocus } from "./keepFocus";

const at = () => document.activeElement?.id;
const tab = (shiftKey = false) => {
  const e = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
  (document.activeElement ?? document.body).dispatchEvent(e);
  return e.defaultPrevented;
};
beforeEach(() => document.addEventListener("keydown", keepTab));
afterEach(() => {
  document.removeEventListener("keydown", keepTab);
  document.body.innerHTML = "";
});

it("goes around inside an open window, both ways, and never out to the page behind it", () => {
  document.body.innerHTML = `<button id="behind"></button>
    <div aria-modal="true"><button id="go"></button><button disabled></button><button id="later"></button></div>`;
  document.getElementById("later")!.focus();
  expect(tab()).toBe(true);
  expect(at()).toBe("go");
  tab(true);
  expect(at()).toBe("later");
  document.getElementById("behind")!.focus();
  tab();
  expect(at()).toBe("go");
});

it("leaves Tab alone with no window open, and between a window's own buttons", () => {
  document.body.innerHTML = `<button id="a"></button><button id="b"></button>`;
  document.getElementById("b")!.focus();
  expect(tab()).toBe(false);
  document.body.innerHTML = `<div aria-modal="true"><button id="a"></button><button id="b"></button></div>`;
  document.getElementById("a")!.focus();
  expect(tab()).toBe(false);
});

it("takes only a focus that is lost, and only from someone who uses the keyboard", () => {
  renderHook(() => useKeepFocus({ current: null }, "here"));
  document.body.innerHTML = `<h1 id="title"></h1><button id="b"></button>`;
  const title = document.getElementById("title");
  catchFocus(title);
  expect(document.activeElement).toBe(document.body);
  tab();
  document.dispatchEvent(new Event("pointerdown"));
  catchFocus(title);
  expect(document.activeElement).toBe(document.body);
  tab();
  catchFocus(title);
  expect(at()).toBe("title");
  document.getElementById("b")!.focus();
  catchFocus(title);
  expect(at()).toBe("b");
});
