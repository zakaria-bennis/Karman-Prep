// @vitest-environment jsdom
// The one light and dark button (founder, 2026-12-28): a real switch to a keyboard and a screen reader.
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

it("is a toggle in the portals, as big as the green ones beside it", () => {
  const css = readFileSync("src/components/shared/sunMoonSwitch.module.css", "utf8");
  const green = readFileSync("src/app/dashboard/student/_portal/settings.module.css", "utf8");
  const size = /width: 52px;\s*height: 32px;/;
  expect(green.slice(green.indexOf(".settings .toggle {"))).toMatch(size);
  expect(css.slice(css.indexOf(".toggle.toggle.toggle {"))).toMatch(size);
  render(<SunMoonSwitch toggle dark aria-label="Dark mode" />);
  expect(screen.getByRole("switch", { name: "Dark mode" })).toBeChecked();
});

it("is one round button on the website, that a finger can press", () => {
  const css = readFileSync("src/components/shared/sunMoonSwitch.module.css", "utf8");
  expect(css).toMatch(/width: 1em;\s*height: 1em;/);
  expect(css).toMatch(/font-size: 44px;/);
});
