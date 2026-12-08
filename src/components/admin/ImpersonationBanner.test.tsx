// @vitest-environment jsdom

// ============================================================
// Component test — ImpersonationBanner.
//
// Covers the prop matrix the banner has to handle:
//   - generic role-only impersonation (no userName): shows the
//     role as the prominent label.
//   - granular per-user impersonation (audit issue #17): shows
//     the userName as the prominent label and the role as a
//     pill.
//   - exit (×) button always renders + is reachable by its
//     accessible label.
//
// The actionClearImpersonation server action is stubbed as a server
// reference, the shape Next.js gives it, so the server HTML can be
// checked: Exit must post the action with no client JavaScript.
// ============================================================

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import ImpersonationBanner from "./ImpersonationBanner";

// The banner imports a server action. Its form binding comes from React's own
// createServerReference (the server build), so the server HTML carries the real hidden field
// Next.js reads. Calls go to a counted stub that never settles, as if the redirect were still on
// its way (the server build refuses to run an action in a browser test).
const callServer = vi.hoisted(() => vi.fn((..._args: unknown[]) => new Promise<void>(() => {})));
vi.mock("@/app/admin/impersonation-actions", () => {
  const load = createRequire(import.meta.url);
  const { createServerReference } = load("next/dist/compiled/react-server-dom-webpack/client.node");
  const real = createServerReference("clear-impersonation", callServer);
  const action = (...args: unknown[]) => callServer("clear-impersonation", args);
  return {
    actionClearImpersonation: Object.assign(action, {
      $$FORM_ACTION: (prefix: string) => real.$$FORM_ACTION(prefix),
    }),
  };
});

describe("ImpersonationBanner", () => {
  it("renders role-only mode with the role as the prominent label", () => {
    render(<ImpersonationBanner role="student" />);
    expect(screen.getByText("Admin viewing as")).toBeVisible();
    expect(screen.getByText("student")).toBeVisible();
  });

  it("renders granular mode with userName as the prominent label and role as a pill", () => {
    render(<ImpersonationBanner role="student" userName="Mid Student" />);
    expect(screen.getByText("Admin viewing as")).toBeVisible();
    expect(screen.getByText("Mid Student")).toBeVisible();
    // Role still rendered, just demoted to the pill.
    expect(screen.getByText("student")).toBeVisible();
  });

  it("falls back to role-only when userName is null", () => {
    render(<ImpersonationBanner role="tutor" userName={null} />);
    expect(screen.getByText("tutor")).toBeVisible();
    // No second occurrence of the role text (no pill).
    expect(screen.getAllByText("tutor")).toHaveLength(1);
  });

  it("renders an accessible exit button regardless of mode", () => {
    render(<ImpersonationBanner role="parent" userName="Jane" />);
    expect(screen.getByRole("button", { name: /Exit impersonation/i })).toBeVisible();
  });

  it("does not crash on a very long userName (regression guard)", () => {
    const longName = "A".repeat(120);
    render(<ImpersonationBanner role="student" userName={longName} />);
    expect(screen.getByText(longName)).toBeVisible();
  });

  it("draws Exit as a form that posts the action before any JavaScript runs", () => {
    const html = renderToString(<ImpersonationBanner role="student" userName="Mid Student" />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const form = doc.querySelector("form");
    expect(form?.getAttribute("method")?.toUpperCase()).toBe("POST");
    // Next.js finds the action by this field when the form is posted the plain way
    expect(
      form?.querySelector('input[type="hidden"][name="$ACTION_ID_clear-impersonation"]')
    ).not.toBeNull();
    const exit = form?.querySelector("button");
    expect(exit?.getAttribute("type")).toBe("submit");
    expect(exit?.getAttribute("aria-label")).toMatch(/Exit impersonation/);
    expect(exit?.hasAttribute("disabled")).toBe(false);
    // no click handler is needed for Exit to work
    expect(html).not.toMatch(/onclick/i);
  });

  it("runs the action once when Exit is pressed twice, and shows it is working", async () => {
    callServer.mockClear();
    render(<ImpersonationBanner role="student" userName="Mid Student" />);
    const exit = screen.getByRole("button", { name: /Exit impersonation/i });
    await act(async () => void fireEvent.click(exit));
    await act(async () => void fireEvent.click(exit));
    expect(callServer).toHaveBeenCalledTimes(1);
    expect(callServer.mock.calls[0][0]).toBe("clear-impersonation");
    expect(exit).toBeDisabled();
    expect(exit.getAttribute("aria-busy")).toBe("true");
  });

  it("leaves the action checking the real admin before it clears anything", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/app/admin/impersonation-actions.ts"),
      "utf8"
    );
    const body = source.slice(source.indexOf("export async function actionClearImpersonation"));
    const guard = body.indexOf("await guardRealAdmin()");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(body.indexOf("store.delete("));
  });
});
