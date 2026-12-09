// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import DidntLoad, { UNREAD_WORDS } from "./DidntLoad";

afterEach(() => {
  cleanup();
  refresh.mockClear();
});

describe("a screen whose read failed", () => {
  it("says so in the words Settings uses, and reads the page again on Try again", () => {
    render(<DidntLoad />);
    expect(screen.getByRole("alert").textContent).toContain(UNREAD_WORDS);
    expect(UNREAD_WORDS).toBe("This didn't load. Try again in a moment.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("reads again its own way when given one (Chat)", () => {
    const again = vi.fn();
    render(<DidntLoad onRetry={again} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(again).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
  });
});
