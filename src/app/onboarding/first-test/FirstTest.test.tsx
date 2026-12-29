// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { existsSync } from "node:fs";
import * as React from "react";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn(), go: vi.fn(), track: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => m,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/lib/analytics/client", () => ({ track: m.track }));
vi.mock("@/components/level-check/ahead", () => ({
  useLevelCheckAhead: () => ({ go: m.go, busy: false }),
}));
vi.mock("../_steps/Guide", () => ({
  Guide: ({ say, children }: { say: string; children?: React.ReactNode }) => (
    <div>
      {say}
      {children}
    </div>
  ),
}));
import { FirstTest } from "./FirstTest";

// React 19 has it; the project's React types are those of 18
const { Activity } = React as typeof React & {
  Activity: React.ComponentType<{ mode: "visible" | "hidden"; children?: React.ReactNode }>;
};

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/onboarding/first-test");
});

it("opens the full test, once", () => {
  render(<FirstTest />);
  const full = screen.getByRole("button", { name: /The full test/ });
  fireEvent.click(full);
  fireEvent.click(full);
  expect(m.push.mock.calls).toEqual([["/learn/exam/99"]]);
  expect(m.go).not.toHaveBeenCalled();
});

it("opens the level check for a student short on time", () => {
  render(<FirstTest />);
  fireEvent.click(screen.getByRole("button", { name: /The level check/ }));
  expect(m.go).toHaveBeenCalledOnce();
  expect(m.push).not.toHaveBeenCalled();
});

it("opens the test chosen on the free test page by itself, and once: Back lands on the choice", () => {
  window.history.replaceState(null, "", "/onboarding/first-test?test=full");
  const { unmount } = render(<FirstTest />);
  expect(screen.getByText("Opening your practice test")).toBeTruthy();
  expect(m.push.mock.calls).toEqual([["/learn/exam/99"]]);
  expect(window.location.search).toBe("");
  unmount();
  render(<FirstTest />);
  expect(screen.getByRole("button", { name: /The full test/ })).toBeTruthy();
  expect(m.push).toHaveBeenCalledOnce();
});

it("asks which test when Back brings the page back as it was left", () => {
  window.history.replaceState(null, "", "/onboarding/first-test?test=full");
  const page = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <FirstTest />
    </Activity>
  );
  const { rerender } = render(page("visible"));
  expect(screen.getByText("Opening your practice test")).toBeTruthy();
  rerender(page("hidden"));
  rerender(page("visible"));
  expect(screen.getByRole("button", { name: /The full test/ })).toBeTruthy();
  expect(m.push).toHaveBeenCalledOnce();
});

it("does the same for the level check, and asks when the address names no test it knows", () => {
  window.history.replaceState(null, "", "/onboarding/first-test?test=short");
  render(<FirstTest />).unmount();
  expect(m.go).toHaveBeenCalledOnce();
  window.history.replaceState(null, "", "/onboarding/first-test?test=other");
  render(<FirstTest />);
  expect(screen.getAllByRole("button")).toHaveLength(2);
  expect(m.push).not.toHaveBeenCalled();
});

// "You have to make two different assets" (founder, 2026-12-24): never one picture at two sizes
it("gives each test its own picture, and both files exist", () => {
  const { container } = render(<FirstTest />);
  const files = [...container.querySelectorAll("img")].map((i) => i.getAttribute("src")!);
  // the full test's laptop comes by day and by night
  expect(new Set(files).size).toBe(3);
  for (const f of files) expect(existsSync(`public${f}`), f).toBe(true);
});
