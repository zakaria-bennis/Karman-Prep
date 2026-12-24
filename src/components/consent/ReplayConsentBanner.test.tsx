// @vitest-environment jsdom
// Where the cookie card asks (website sweep, 2026-12-09): the marketing pages ask; the portal screens and
// the guided forms, where on a phone it sat over the visitor's Continue, never do.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const nav = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
vi.mock("@/components/portal/Fox", () => ({ Fox: () => null }));

import ReplayConsentBanner, { cardHiddenOn } from "./ReplayConsentBanner";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  nav.path = "/";
});

const card = () => screen.queryByRole("dialog");

describe("the cookie card", () => {
  it.each([
    "/reserve",
    "/reserve/welcome",
    "/reserve/pay",
    "/call",
    "/private-tutoring/start",
    "/auth/sign-in",
    "/auth/sign-up/verify-email-address",
    "/join/student/abc",
    "/join/parent/abc",
    "/tutors/welcome",
    "/coming-soon",
    "/dev/registration",
    "/onboarding",
    "/checkout/pay",
    "/billing",
    "/dashboard/student",
  ])("is not asked on %s", (path) => {
    nav.path = path;
    render(<ReplayConsentBanner show />);
    expect(card()).toBeNull();
  });

  it.each([
    "/",
    "/about",
    "/program",
    "/private-tutoring",
    "/pricing",
    "/schools",
    "/faq",
    "/for-tutors",
  ])("still asks on the marketing page %s", (path) => {
    nav.path = path;
    render(<ReplayConsentBanner show />);
    expect(card()).toHaveTextContent("Allow all");
    expect(card()).toHaveTextContent("Essentials only");
  });

  it("matches whole path segments only", () => {
    expect(cardHiddenOn("/reserve")).toBe(true);
    expect(cardHiddenOn("/reserved")).toBe(false);
    expect(cardHiddenOn("/caller")).toBe(false);
    expect(cardHiddenOn("/tutors")).toBe(false);
    expect(cardHiddenOn(null)).toBe(false);
  });

  it("is never asked where no answer is needed", () => {
    nav.path = "/about";
    render(<ReplayConsentBanner show={false} />);
    expect(card()).toBeNull();
  });
});

describe("the cookie card on a phone", () => {
  /** A phone's screen, `scrolled` down a page this tall. */
  const phone = (scrolled: number, pageHeight = 4000) => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("max-width: 1099px") }));
    vi.stubGlobal("innerHeight", 800);
    vi.stubGlobal("scrollY", scrolled);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(pageHeight);
  };
  afterEach(() => vi.restoreAllMocks());

  it("waits until the opening has been scrolled past, then stays", () => {
    phone(0);
    render(<ReplayConsentBanner show />);
    expect(card()).toBeNull();
    phone(200);
    fireEvent.scroll(window);
    expect(card()).toBeNull();
    phone(400);
    fireEvent.scroll(window);
    expect(card()).toHaveTextContent("Essentials only");
    phone(0);
    fireEvent.scroll(window);
    expect(card()).not.toBeNull();
  });

  it("asks at once on a page too short to scroll", () => {
    phone(0, 900);
    render(<ReplayConsentBanner show />);
    expect(card()).not.toBeNull();
  });
});
