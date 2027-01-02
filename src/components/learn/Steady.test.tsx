// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Steady } from "./Steady";

describe("Steady", () => {
  it("holds the room of the widest value, unseen and unread, and shows only the value of now", () => {
    const { container, rerender } = render(<Steady widest="100%">9%</Steady>);
    const [held, shown] = container.querySelectorAll<HTMLElement>("span > span");
    expect(held.textContent).toBe("000%");
    expect(held.style.visibility).toBe("hidden");
    expect(held.getAttribute("aria-hidden")).toBe("true");
    expect(shown.textContent).toBe("9%");
    // both lie in one place, the digits at its right
    expect(held.style.gridArea).toBe(shown.style.gridArea);
    expect((shown.parentElement as HTMLElement).style.justifyItems).toBe("end");
    rerender(<Steady widest="100%">100%</Steady>);
    expect(shown.textContent).toBe("100%");
  });
});
