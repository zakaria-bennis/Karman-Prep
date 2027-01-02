// @vitest-environment jsdom
// The arrow keys in the calendar and its times (arrowKeys.ts).
import { describe, expect, it } from "vitest";
import { arrowTo } from "./arrowKeys";

/** Seven buttons, three to a row; the fifth cannot be pressed. */
function grid() {
  return Array.from({ length: 7 }, (_, n) => {
    const b = document.createElement("button");
    b.textContent = String(n);
    b.disabled = n === 4;
    b.getBoundingClientRect = () => new DOMRect((n % 3) * 50, Math.floor(n / 3) * 50, 44, 44);
    return b;
  });
}

describe("arrowTo", () => {
  const all = grid();
  const to = (from: number, key: string) => arrowTo(all, all[from], key)?.textContent ?? null;

  it("goes one on and one back, over what cannot be pressed", () => {
    expect(to(0, "ArrowRight")).toBe("1");
    expect(to(3, "ArrowRight")).toBe("5");
    expect(to(5, "ArrowLeft")).toBe("3");
  });

  it("goes up and down its own column", () => {
    expect(to(0, "ArrowDown")).toBe("3");
    expect(to(6, "ArrowUp")).toBe("3");
    expect(to(1, "ArrowDown")).toBeNull();
  });

  it("goes to the first and the last", () => {
    expect(to(3, "Home")).toBe("0");
    expect(to(3, "End")).toBe("6");
  });

  it("leaves every other key alone", () => {
    expect(to(3, "a")).toBeNull();
    expect(arrowTo(all, document.body, "ArrowRight")).toBeNull();
  });
});
