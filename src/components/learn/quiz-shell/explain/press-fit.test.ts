// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fitRow, sizeToFit } from "./press-fit";

describe("a typed line too long for its row", () => {
  it("is written smaller by as much as it is too wide, and never tiny", () => {
    expect(sizeToFit(20, 300, 280)).toBeNull();
    expect(sizeToFit(20, 270, 300)).toBe(18);
    expect(sizeToFit(20, 100, 400)).toBe(12);
    expect(sizeToFit(20, 0, 400)).toBeNull();
  });

  it("changes only its own row", () => {
    const frame = document.createElement("div");
    frame.innerHTML = ["a", "b"]
      .map(
        (id) =>
          `<div data-row-id="${id}"><i class="mq-root-block" style="font-size:20px"></i></div>`
      )
      .join("");
    for (const el of frame.querySelectorAll(".mq-root-block")) {
      Object.defineProperty(el, "clientWidth", { value: 270 });
      Object.defineProperty(el, "scrollWidth", { value: 300 });
    }
    document.body.append(frame);
    fitRow(frame, "a");
    const size = (id: string) =>
      frame
        .querySelector<HTMLElement>(`[data-row-id="${id}"]`)
        ?.style.getPropertyValue("--kc-size-math");
    expect([size("a"), size("b")]).toEqual(["18px", ""]);
  });
});
