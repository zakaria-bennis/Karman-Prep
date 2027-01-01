// @vitest-environment jsdom
// The Schedule tab opens no payment and fetches nothing of Stripe's until Add hours is pressed
// (founder, 2026-12-29: "only at payment").
import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ loadStripe: vi.fn(() => new Promise(() => {})) }));
vi.mock("./session-actions", () => ({ sessionEnded: async () => null }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("@/app/dashboard/calendar-feed-actions", () => ({}));
vi.mock("@stripe/stripe-js/pure", () => ({ loadStripe: m.loadStripe }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: true, userId: "user_1" }) }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn(), from: vi.fn(), set: vi.fn() } }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./homeworkMotion", async (load) => ({ ...(await load<object>()), calm: () => true }));
import Schedule from "./Schedule";

it("pressing Add hours is what opens the payment", async () => {
  const fetched = vi.fn(async (_url: string, _init?: RequestInit) =>
    Response.json({
      clientSecret: "pi_secret",
      intentId: "pi_1",
      publishableKey: "pk_test_made_up",
    })
  );
  vi.stubGlobal("fetch", fetched);
  window.matchMedia = ((media: string) => ({
    matches: true,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const shell = document.body.appendChild(document.createElement("div"));
  shell.className = "kp-shell";
  render(<Schedule onGo={() => {}} />, { container: shell });
  await act(() => new Promise((done) => setTimeout(done, 50)));
  const opened = () => fetched.mock.calls.filter(([url]) => url === "/api/schedule/hours").length;
  expect(opened()).toBe(0);
  expect(m.loadStripe).not.toHaveBeenCalled();

  await act(async () => fireEvent.click(screen.getAllByRole("button", { name: "Add hours" })[0]));
  expect(screen.getByRole("dialog", { name: "Add hours" })).toBeTruthy();
  await act(() => new Promise((done) => setTimeout(done, 50)));
  expect(opened()).toBe(1);
  expect(m.loadStripe).toHaveBeenCalledTimes(1);
});
