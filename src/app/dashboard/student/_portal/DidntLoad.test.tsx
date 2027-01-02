// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: refresh }) }));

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

it("nothing in the portal asks for it with router.refresh, which leaves Back without a page (useFreshPage.ts)", () => {
  const all = readdirSync(__dirname, { recursive: true, encoding: "utf8" });
  const asks = all.filter(
    (f) =>
      /\.tsx?$/.test(f) &&
      !f.includes(".test.") &&
      readFileSync(join(__dirname, f), "utf8")
        .split("\n")
        .some((l) => !l.trimStart().startsWith("//") && l.includes("router.refresh("))
  );
  expect(asks).toEqual([]);
});
