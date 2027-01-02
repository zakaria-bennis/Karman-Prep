// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { shouldClose, swipeStarts } from "./sheetSwipe";

describe("a finger on a sheet", () => {
  const sheet = document.createElement("div");
  sheet.innerHTML = `<div id="list"><button>Lesson</button></div><input /><div data-own-drag><i></i></div>`;
  const list = sheet.querySelector("#list")!;

  it("pulls it from anywhere while nothing under the finger is scrolled", () => {
    expect(swipeStarts(sheet.querySelector("button")!, sheet)).toBe(true);
  });
  it("scrolls a list that is partway down back up first", () => {
    list.scrollTop = 40;
    expect(swipeStarts(sheet.querySelector("button")!, sheet)).toBe(false);
    list.scrollTop = 0;
  });
  it("leaves a field, and anything that slides by itself, its own finger", () => {
    expect(swipeStarts(sheet.querySelector("input")!, sheet)).toBe(false);
    expect(swipeStarts(sheet.querySelector("i")!, sheet)).toBe(false);
  });
  it("closes at a third of its height, 200 at most, or at a flick", () => {
    expect(shouldClose(99, 900, 300)).toBe(false);
    expect(shouldClose(101, 900, 300)).toBe(true);
    expect(shouldClose(201, 900, 900)).toBe(true);
    expect(shouldClose(40, 50, 600)).toBe(true);
    expect(shouldClose(10, 5, 600)).toBe(false);
    expect(shouldClose(-50, 50, 600)).toBe(false);
  });
});
