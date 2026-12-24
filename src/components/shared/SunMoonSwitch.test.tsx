// @vitest-environment jsdom
// The one light and dark switch (founder, 2026-12-23): a real switch to a keyboard and a screen reader.
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { SunMoonSwitch } from "./SunMoonSwitch";

it("says whether it is dark, and is pressed like any button", () => {
  const press = vi.fn();
  const { rerender } = render(<SunMoonSwitch dark aria-label="Dark mode" onClick={press} />);
  const it_ = screen.getByRole("switch", { name: "Dark mode" });
  expect(it_).toBeChecked();
  fireEvent.click(it_);
  expect(press).toHaveBeenCalledOnce();
  rerender(<SunMoonSwitch dark={false} aria-label="Dark mode" onClick={press} />);
  expect(it_).not.toBeChecked();
});

it("stands still when motion is reduced, by the device or in Settings", () => {
  const css = readFileSync("src/components/shared/sunMoonSwitch.module.css", "utf8");
  expect(css).toMatch(
    /prefers-reduced-motion: reduce\)\s*\{[^}]*\{\s*transition: none !important;/
  );
  expect(css).toMatch(/\[data-kp-still\]\) [^{]*\{\s*transition: none !important;/);
});
