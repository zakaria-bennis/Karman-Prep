// @vitest-environment jsdom
// The studio's bar leads the founder back to the admin; a helper has none. And the line that says what to tap stands
// above the page, never over it. (Whether it does is seen in a browser; here, that it is not lifted out of the flow.)
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Bar from "./Bar";

afterEach(cleanup);
const bar = (admin: boolean) =>
  render(
    <Bar
      admin={admin}
      title="Home"
      where="Marketing site, 1 of 138"
      panel={null}
      count={0}
      viewport="laptop"
      onBack={vi.fn()}
      onNext={vi.fn()}
      onPanel={vi.fn()}
      onViewport={vi.fn()}
    />
  );

it("has a way back to the admin for the founder alone", () => {
  bar(true);
  expect(screen.getByRole("link", { name: "Back to the admin" })).toHaveAttribute("href", "/admin");
  cleanup();
  bar(false);
  expect(screen.queryByRole("link")).toBeNull();
});

it("keeps the line above the page, and the welcome's dots round", () => {
  const css = readFileSync("src/app/studio/_ui/helper/helper.module.css", "utf8");
  expect(css.match(/\n\.hint \{[^}]*\}/)![0]).not.toContain("position: absolute");
  expect(css).not.toMatch(/\.dots span,\s*(\/\*[^*]*\*\/\s*)?\.smallGo/);
});
