// @vitest-environment jsdom
// Where the cookie card asks (website sweep, 2026-12-09): the marketing pages ask; the portal screens and
// the guided forms, where on a phone it sat over the visitor's Continue, never do.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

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
    "/research",
    "/reserve",
    "/reserve/welcome",
    "/reserve/pay",
    "/call",
    "/contact",
    "/private-tutoring/start",
    "/auth/sign-in",
    "/auth/sign-up/verify-email-address",
    "/join/student/abc",
    "/join/parent/abc",
    "/tutors/welcome",
    "/coming-soon",
    "/dev/onboarding",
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

describe("the cookie card and the page's opening", () => {
  /** A screen 800 tall, `scrolled` down a page this tall. */
  const at = (scrolled: number, pageHeight = 4000) => {
    vi.stubGlobal("innerHeight", 800);
    vi.stubGlobal("scrollY", scrolled);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(pageHeight);
  };
  afterEach(() => vi.restoreAllMocks());

  it("waits until the opening has been scrolled past, then stays", () => {
    at(0);
    render(<ReplayConsentBanner show />);
    expect(card()).toBeNull();
    at(200);
    fireEvent.scroll(window);
    expect(card()).toBeNull();
    at(400);
    fireEvent.scroll(window);
    expect(card()).toHaveTextContent("Essentials only");
    at(0);
    fireEvent.scroll(window);
    expect(card()).not.toBeNull();
  });

  it("asks when the answer arrives after the visitor has scrolled past and stopped", async () => {
    nav.path = "/faq";
    at(0);
    const { rerender } = render(<ReplayConsentBanner show={false} />);
    at(400);
    rerender(<ReplayConsentBanner show />);
    expect(await screen.findByRole("dialog")).toHaveTextContent("Allow all");
  });

  it("asks at once on a page too short to scroll", () => {
    at(0, 900);
    render(<ReplayConsentBanner show />);
    expect(card()).not.toBeNull();
  });
});

it("answered with the keyboard, gives the place on the page back", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}"))
  );
  render(
    <>
      <button type="button">On the page</button>
      <ReplayConsentBanner show />
    </>
  );
  const here = screen.getByRole("button", { name: "On the page" });
  here.focus();
  const no = screen.getByRole("button", { name: "Essentials only" });
  no.focus();
  // the test's browser does not know a focus that came by key
  const asked = vi.spyOn(no, "matches").mockReturnValue(true);
  fireEvent.click(no);
  expect(asked).toHaveBeenCalledWith(".kc :focus-visible");
  await vi.waitFor(() => expect(card()).toBeNull());
  expect(here).toHaveFocus();
});

it("keeps what the keyboard goes to above itself, and gives the room back", () => {
  const room = () => document.documentElement.style.scrollPaddingBottom;
  const { unmount } = render(<ReplayConsentBanner show />);
  expect(room()).not.toBe("");
  unmount();
  expect(room()).toBe("");
});

it("goes when it is answered in another tab", () => {
  nav.path = "/pricing";
  vi.stubGlobal("scrollY", 2000);
  render(<ReplayConsentBanner show />);
  expect(card()).not.toBeNull();
  act(
    () => void window.dispatchEvent(new StorageEvent("storage", { key: "karman:consent-answered" }))
  );
  expect(card()).toBeNull();
});
