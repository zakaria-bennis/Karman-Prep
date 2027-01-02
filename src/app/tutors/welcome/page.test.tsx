// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TutorWelcome } from "@/lib/tutor-affiliate/welcome";

const c = vi.hoisted(() => ({
  userId: "u" as string | null,
  found: { state: "missing" } as unknown,
  ask: vi.fn(),
  replace: vi.fn(),
  hook: { signOut: vi.fn(), signOutTo: vi.fn(), leaving: false, stuck: false },
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
  useRouter: () => ({ replace: c.replace }),
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: c.userId }) }));
vi.mock("@/lib/tutor-affiliate/welcome", () => ({
  CHECKS: 12,
  CHECK_SECONDS: 5,
  tutorWelcome: async (id: string, how: object) => {
    c.ask(id, how);
    return c.found;
  },
}));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/live/kit", () => ({ orb: () => () => {} }));
vi.mock("@/components/site/SitePage", () => ({
  default: ({ corner, children }: { corner: ReactNode; children: ReactNode }) => (
    <>
      {corner}
      {children}
    </>
  ),
}));
vi.mock("@/app/dashboard/student/_portal/useSignOut", () => ({ useSignOut: () => c.hook }));
import Page from "./page";

const PAY = "%2Fcheckout%2Fstart%3Fplan%3Dtutor-affiliate";
const open = (query: Record<string, string> = {}) => Page({ searchParams: Promise.resolve(query) });
const show = async (found: TutorWelcome, query: Record<string, string> = {}) => {
  c.found = found;
  return render(await open(query));
};
const press = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const link = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");

beforeEach(() => {
  c.userId = "u";
  c.ask.mockClear();
  c.replace.mockClear();
  c.hook = { signOut: vi.fn(), signOutTo: vi.fn(), leaving: false, stuck: false };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("before any screen", () => {
  it("sends someone signed out to sign in, and back here with Stripe's mark kept", async () => {
    c.userId = null;
    await expect(open()).rejects.toThrow("to /auth/sign-in?redirect_url=%2Ftutors%2Fwelcome");
    await expect(open({ from: "stripe" })).rejects.toThrow(
      "to /auth/sign-in?redirect_url=%2Ftutors%2Fwelcome%3Ffrom%3Dstripe"
    );
    expect(c.ask).not.toHaveBeenCalled();
  });

  it("opens the tutor portal for an active plan", async () => {
    c.found = { state: "open" };
    await expect(open()).rejects.toThrow("to /tutor");
  });

  it("reads nothing else from the address", async () => {
    await show({ state: "missing" }, { from: "https://evil.example", try: "999", role: "tutor" });
    expect(c.ask).toHaveBeenCalledWith("u", { fromStripe: false, checks: 0 });
  });
});

describe("an account that can't hold the plan", () => {
  it.each([
    ["parent", "This is a parent account"],
    ["student", "This is a student account"],
    ["team", "This is a Karman team account"],
  ] as const)("a %s's is named, with three ways on", async (as, headline) => {
    await show({ state: "refused", as, email: "maya@example.com" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(headline);
    expect(screen.getByText("maya@example.com").tagName).toBe("B");
    press(/Create a tutor account/);
    expect(c.hook.signOutTo).toHaveBeenLastCalledWith(`/auth/sign-up?redirect_url=${PAY}`);
    press(/Sign in as a tutor/);
    expect(c.hook.signOutTo).toHaveBeenLastCalledWith(`/auth/sign-in?redirect_url=${PAY}`);
    expect(link(/Go to my portal/)).toBe("/portal");
    press(/^Sign out$/);
    expect(c.hook.signOutTo).toHaveBeenLastCalledWith("/");
  });

  it("the pressed button says so and the others wait", async () => {
    const page = await show({ state: "refused", as: "parent", email: "" });
    press(/Create a tutor account/);
    c.hook = { ...c.hook, leaving: true };
    page.rerender(await open());
    const busy = screen.getByRole("button", { name: "Signing you out" });
    expect(busy.getAttribute("aria-busy")).toBe("true");
    press(/Sign in as a tutor/);
    expect(c.hook.signOutTo).toHaveBeenCalledTimes(1);
  });

  it("says what to do when signing out fails", async () => {
    c.hook.stuck = true;
    await show({ state: "refused", as: "parent", email: "" });
    expect(screen.getByRole("alert").textContent).toMatch(
      /still signed in.*press the button again/
    );
    expect(screen.getByText(/^This account can't be used/)).toBeTruthy();
  });
});

describe("after paying", () => {
  it("asks the server again every five seconds, twelve times, then stops", async () => {
    vi.useFakeTimers();
    await show({ state: "confirming" }, { from: "stripe" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Confirming your plan");
    act(() => vi.advanceTimersByTime(5000));
    expect(c.replace).toHaveBeenLastCalledWith("/tutors/welcome?from=stripe&try=1", {
      scroll: false,
    });
    act(() => vi.advanceTimersByTime(120_000));
    expect(c.replace).toHaveBeenCalledTimes(12);
    expect(c.replace.mock.lastCall?.[0]).toBe("/tutors/welcome?from=stripe&try=12");
  });

  it("with no plan, offers another check, help, and the way back to the offer", async () => {
    await show({ state: "late", email: "a@b.co" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "We don't see your plan yet"
    );
    expect(link(/Check again/)).toBe("/tutors/welcome");
    cleanup();
    await show({ state: "late", email: "a@b.co" }, { from: "stripe", try: "12" });
    expect(link(/Check again/)).toBe("/tutors/welcome?from=stripe&try=12");
    expect(link(/Contact us/)).toBe("/contact");
    expect(link(/I haven't paid yet/)).toBe("/for-tutors");
  });

  it("with no record, signs out before signing in again, and comes back here", async () => {
    await show({ state: "missing" }, { from: "stripe" });
    press(/^Sign in$/);
    expect(c.hook.signOutTo).toHaveBeenCalledWith(
      "/auth/sign-in?redirect_url=%2Ftutors%2Fwelcome%3Ffrom%3Dstripe"
    );
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("offers the payment page again when it broke, and says nothing was charged", async () => {
    await show({ state: "late", email: "ana@example.com" }, { said: "checkout-failed" });
    expect(screen.getByText(/haven't been charged/)).toHaveTextContent("billing@karmanprep.com");
    expect(link(/try again/i)).toBe("/checkout/start?plan=tutor-affiliate");
  });
});
