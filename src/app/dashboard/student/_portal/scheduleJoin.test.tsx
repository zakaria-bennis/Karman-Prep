// @vitest-environment jsdom
// A real Private session is never closed by the page: joining is kept only on the device, so a
// reload or a second device read "not joined" and marked a running session Missed (sweep,
// 2026-12-09). Join stays open until the session ends; the design page keeps its own rule.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ real: true, miss: vi.fn() }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn(), set: vi.fn() } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("./SchedulePhoto", () => ({ default: () => null }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./scheduleMotion", () => ({
  breathe: vi.fn(),
  press: vi.fn(),
  useCount: (v: number) => v,
}));
vi.mock("./scheduleStore", () => ({
  isReal: () => h.real,
  schedule: { miss: h.miss, join: vi.fn() },
  tutorFirst: () => "Jordan",
}));

import { Next } from "./ScheduleBits";
import { RULES, MIN, type Account, type Session } from "./scheduleData";

const START = Date.parse("2026-12-10T22:00:00Z");
const session: Session = { id: "s1", start: START, minutes: 60, focus: [], state: "booked" };
const account = { sessions: [session], moves: [] } as unknown as Account;
// a reload twenty minutes in: past the ten-minute grace, before the end
const now = START + (RULES.graceMinutes + 10) * MIN;

afterEach(() => {
  cleanup();
  h.miss.mockClear();
});

describe("a session's Join, after a reload past the grace minutes", () => {
  it("stays open for a real student, and the page marks nothing missed", () => {
    h.real = true;
    render(<Next account={account} session={session} now={now} onMove={() => {}} />);
    expect(screen.getByRole("button", { name: /Join/ })).toBeEnabled();
    expect(h.miss).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toMatch(/Closes/);
  });

  it("closes on the design page, as before", () => {
    h.real = false;
    render(<Next account={account} session={session} now={now} onMove={() => {}} />);
    expect(screen.getByRole("button", { name: /Join/ })).toBeDisabled();
    expect(h.miss).toHaveBeenCalledWith("s1");
  });
});
