// @vitest-environment jsdom
// The arrow keys go into the profile's menu and round it, and leave the page behind where it is.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
vi.mock("./useSignOut", () => ({ useSignOut: () => ({ signOut: vi.fn(), leaving: false }) }));
import { AccountMenu } from "./More";

it("takes the arrows, from the profile into the menu and round its ends", () => {
  render(
    <>
      <button data-account>Profile</button>
      <input aria-label="Elsewhere" />
      <AccountMenu open still dark onDark={vi.fn()} onSettings={vi.fn()} onClose={vi.fn()} />
    </>
  );
  /** Whether the browser was left to scroll. */
  const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
  const settings = screen.getByRole("menuitem", { name: "Settings" });
  const out = screen.getByRole("menuitem", { name: "Sign out" });
  screen.getByRole("button", { name: "Profile" }).focus();
  expect(press("ArrowDown")).toBe(false);
  expect(settings).toHaveFocus();
  press("ArrowUp");
  expect(out).toHaveFocus();
  expect(press("ArrowDown")).toBe(false);
  expect(settings).toHaveFocus();
  press("End");
  expect(out).toHaveFocus();
  // a field's own arrows are left alone
  screen.getByRole("textbox").focus();
  expect(press("ArrowDown")).toBe(true);
});
