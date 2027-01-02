// @vitest-environment jsdom
// The sign-in page must not be drawn twice (error 418, found 2026-12-30): when Clerk is ready before React has
// taken over the server's page, its form has a box more than the server drew.
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const clerk = vi.hoisted(() => ({ loaded: false }));
vi.mock("@clerk/nextjs", () => {
  // as Clerk's own form is drawn: what stands in for it, and its box only once Clerk is ready
  const Form = ({ fallback }: { fallback?: React.ReactNode }) => (
    <>
      {clerk.loaded ? null : fallback}
      {clerk.loaded ? <div data-clerk-component="Form" /> : null}
    </>
  );
  const kept = { addListener: () => () => {} };
  return { SignIn: Form, SignUp: Form, useClerk: () => kept };
});
vi.mock("next/navigation", () => ({ usePathname: () => "/auth/sign-in" }));
vi.mock("./use-loop-breaker", () => ({ useLoopBreaker: () => {} }));
vi.mock("@/components/site/live/kit", () => ({ orb: () => () => {} }));
import CabinStage from "./CabinStage";

const page = <CabinStage mode="sign-in" greetings={["Hello"]} />;
let box: HTMLDivElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  clerk.loaded = false;
  box = document.createElement("div");
  box.innerHTML = renderToString(page);
  document.body.append(box);
});
afterEach(() => {
  box.remove();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("the sign-in page as React takes it over", () => {
  it("draws Google and Microsoft on the server", () => {
    expect(box.textContent).toContain("Continue with Google");
    expect(box.textContent).toContain("Continue with Microsoft");
  });

  for (const ready of [true, false])
    it(`keeps the server's page when Clerk is ${ready ? "already" : "not yet"} ready`, async () => {
      clerk.loaded = ready;
      const wrong = vi.fn();
      const section = box.querySelector("section");
      const root = await act(async () => hydrateRoot(box, page, { onRecoverableError: wrong }));
      expect(wrong).not.toHaveBeenCalled();
      expect(box.querySelector("section")).toBe(section);
      expect(box.querySelectorAll('[data-clerk-component="Form"]')).toHaveLength(ready ? 1 : 0);
      if (!ready) expect(box.textContent).toContain("Continue with Google");
      await act(async () => root.unmount());
    });

  for (const [way, words] of [
    ["google", "Continue with Google"],
    ["microsoft", "Continue with Microsoft"],
    ["email", "Continue with email"],
  ])
    it(`marks ${way} as last used, once React is there and on no other button`, async () => {
      localStorage.setItem("karman:last-way", way);
      expect(box.querySelector(".last-used")).toBeNull();
      const wrong = vi.fn();
      const root = await act(async () => hydrateRoot(box, page, { onRecoverableError: wrong }));
      expect(wrong).not.toHaveBeenCalled();
      const marks = [...box.querySelectorAll(".last-used")];
      expect(marks).toHaveLength(1);
      expect(marks[0].closest("button")?.textContent).toBe(`${words}Last used`);
      await act(async () => root.unmount());
    });

  it("does not take a double tap on email for a tap on the other page's link", async () => {
    const root = await act(async () => hydrateRoot(box, page));
    const tap = (at: Element) => {
      const click = new MouseEvent("click", { bubbles: true, cancelable: true });
      act(() => void at.dispatchEvent(click));
      return click.defaultPrevented;
    };
    const other = box.querySelector(".cb-foot a")!;
    const clock = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    tap(box.querySelector(".cb-email-pill")!);
    clock.mockReturnValue(1_000_200);
    expect(tap(other)).toBe(true);
    clock.mockReturnValue(1_002_000);
    expect(tap(other)).toBe(false);
    clock.mockRestore();
    await act(async () => root.unmount());
  });

  it("says at once that cookies are blocked, and nothing where they are not", async () => {
    const root = await act(async () => hydrateRoot(box, page));
    expect(box.textContent).not.toContain("blocking cookies");
    await act(async () => root.unmount());
    box.innerHTML = renderToString(page);
    const jar = vi.spyOn(Document.prototype, "cookie", "get").mockReturnValue("");
    const blocked = await act(async () => hydrateRoot(box, page));
    jar.mockRestore();
    expect(box.textContent).toContain("Your browser is blocking cookies");
    await act(async () => blocked.unmount());
  });
});
