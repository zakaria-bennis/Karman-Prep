// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ push: vi.fn(), prefetch: vi.fn(), go: vi.fn(), track: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => m }));
vi.mock("@/lib/analytics/client", () => ({ track: m.track }));
vi.mock("@/components/level-check/ahead", () => ({
  useLevelCheckAhead: () => ({ go: m.go, busy: false }),
}));
vi.mock("../_steps/Guide", () => ({
  Guide: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
import { FirstTest } from "./FirstTest";

beforeEach(() => vi.clearAllMocks());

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
