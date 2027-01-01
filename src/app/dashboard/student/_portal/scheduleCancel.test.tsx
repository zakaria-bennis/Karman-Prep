// @vitest-environment jsdom
// Cancel, for a student whose tutor has no booking calendar yet: the page says so before it asks for a yes
// it could not carry out.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ none: true, cancel: vi.fn(), chat: vi.fn() }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("@/app/dashboard/calendar-feed-actions", () => ({}));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn(), set: vi.fn() } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("./SchedulePhoto", () => ({ default: () => null }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./scheduleStore", () => ({
  isReal: () => true,
  noCalendar: () => h.none,
  schedule: { cancel: h.cancel },
  tutorFirst: () => "Tina",
}));

import { Changes } from "./ScheduleBits";
import type { Account, Session } from "./scheduleData";

const now = Date.parse("2027-01-04T15:00:00Z");
const session: Session = {
  id: "s1",
  start: now + 5 * 86_400_000,
  minutes: 60,
  focus: [],
  state: "booked",
};
const account = { sessions: [session], moves: [], latePass: true } as unknown as Account;
const open = () => {
  render(
    <Changes account={account} session={session} now={now} onMove={() => {}} onChat={h.chat} />
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
};

afterEach(() => {
  cleanup();
  h.cancel.mockClear();
  h.chat.mockClear();
});

describe("canceling a session", () => {
  it("is not asked for while the tutor's calendar isn't open", () => {
    h.none = true;
    open();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Tina’s calendar isn’t open yet. Message Tina to cancel."
    );
    expect(screen.queryByRole("button", { name: "Yes, cancel" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Write a message" }));
    expect(h.chat).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("is asked and sent when it is", () => {
    h.none = false;
    open();
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel" }));
    expect(h.cancel).toHaveBeenCalledWith("s1", now);
  });
});

it("opens the chat too where only the tutor can still change it", () => {
  const close = { ...session, start: now + 5 * 3_600_000 };
  const spent = { ...account, sessions: [close], latePass: false } as Account;
  render(<Changes account={spent} session={close} now={now} onMove={() => {}} onChat={h.chat} />);
  expect(screen.getByText("Inside 24 hours. Message Tina to change it.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Write a message" }));
  expect(h.chat).toHaveBeenCalledOnce();
});

it("says the month's limit, and when new moves come, once they are used", () => {
  const used = { ...account, moves: [now - 1000, now - 2000, now - 3000] } as Account;
  render(<Changes account={used} session={session} now={now} onMove={() => {}} onChat={h.chat} />);
  expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
  expect(
    screen.getByText("The limit is 3 moves a month. New ones come on the 1st.")
  ).toBeInTheDocument();
});
