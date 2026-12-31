// @vitest-environment jsdom
// A real Private session is never closed by the page: joining is kept only on the device, so a
// reload or a second device read "not joined" and marked a running session Missed (sweep,
// 2026-12-09). Join stays open until the session ends; the design page keeps its own rule.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ real: true, miss: vi.fn(), join: vi.fn(), chat: vi.fn() }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn(), set: vi.fn() } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/app/dashboard/calendar-feed-actions", () => ({
  getCalendarFeedLinks: async () => ({
    webcalUrl: "webcal://k.test/x.ics",
    googleUrl: "https://calendar.google.com/x",
  }),
}));
vi.mock("./SchedulePhoto", () => ({ default: () => null }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./scheduleMotion", () => ({
  breathe: vi.fn(),
  press: vi.fn(),
  useCount: (v: number) => v,
}));
vi.mock("./scheduleStore", () => ({
  isReal: () => h.real,
  schedule: { sync: vi.fn(), miss: h.miss, join: h.join },
  tutorFirst: () => "Jordan",
}));

import { Next, Past, SyncOffer } from "./ScheduleBits";
import { RULES, MIN, type Account, type Session } from "./scheduleData";

const START = Date.parse("2026-12-10T22:00:00Z");
const session: Session = {
  id: "s1",
  start: START,
  minutes: 60,
  focus: [],
  state: "booked",
  joinUrl: "https://zoom.us/j/1",
};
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
    render(
      <Next account={account} session={session} now={now} onMove={() => {}} onChat={h.chat} />
    );
    expect(screen.getByRole("button", { name: /Join/ })).toBeEnabled();
    expect(h.miss).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toMatch(/Closes/);
  });

  it("closes on the design page, as before", () => {
    h.real = false;
    render(
      <Next account={account} session={session} now={now} onMove={() => {}} onChat={h.chat} />
    );
    expect(screen.getByRole("button", { name: /Join/ })).toBeDisabled();
    expect(h.miss).toHaveBeenCalledWith("s1");
  });
});

describe("a real session with something missing", () => {
  it("with no meeting to open, offers the tutor's chat and never says they are in it", () => {
    h.real = true;
    const bare = { ...session, joinUrl: undefined };
    render(<Next account={account} session={bare} now={now} onMove={() => {}} onChat={h.chat} />);
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
    screen.getByRole("button", { name: "Message Jordan" }).click();
    expect(h.chat).toHaveBeenCalledOnce();
    expect(h.join).not.toHaveBeenCalled();
  });

  it("a past one says when its status isn't here yet, and opens Homework", () => {
    h.real = true;
    const homework = vi.fn();
    render(<Past session={session} onDone={() => {}} onHomework={homework} />);
    expect(document.body.textContent).toContain("The status for this session isn't here yet.");
    screen.getByRole("button", { name: "Open Homework" }).click();
    expect(homework).toHaveBeenCalledOnce();
  });

  it("shows the tutor's status word for word, whatever became of the session", () => {
    h.real = true;
    const status =
      "Session Duration\n\n4–5 PM (1 hour)\n\nNext Steps\n\nRead chapter 2.\n\nBest regards,\nJordan";
    render(<Past session={{ ...session, status }} onDone={() => {}} onHomework={() => {}} />);
    expect(screen.getAllByRole("heading", { level: 3 }).map((x) => x.textContent)).toEqual([
      "Session Duration",
      "Next Steps",
    ]);
    expect(document.body.textContent).toContain("Best regards,\nJordan");
    expect(document.body.textContent).not.toMatch(/isn't here yet|parents|\bnote/i);
    cleanup();
    render(
      <Past
        session={{ ...session, state: "missed", status }}
        onDone={() => {}}
        onHomework={() => {}}
      />
    );
    expect(document.body.textContent).toMatch(/You weren't there.*Read chapter 2\./);
    cleanup();
    render(
      <Past session={{ ...session, state: "missed" }} onDone={() => {}} onHomework={() => {}} />
    );
    expect(document.body.textContent).not.toContain("isn't here yet");
  });

  it("a past one's recording comes first, with the status under it", () => {
    h.real = true;
    const recording = { id: "r1", state: "making" as const, until: "2027-04-05T23:00:00Z" };
    render(<Past session={{ ...session, recording }} onDone={() => {}} onHomework={() => {}} />);
    expect(document.body.textContent).toMatch(
      /The recording is being made\..*isn't here yet.*Open Homework/
    );
  });

  it("offers their calendar with the account's own link", async () => {
    h.real = true;
    window.matchMedia = ((q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as never;
    const opened = vi.spyOn(window, "open").mockReturnValue(null);
    render(<SyncOffer sync="ask" />);
    (await screen.findByRole("button", { name: /Google Calendar/ })).click();
    expect(opened.mock.calls[0][0]).toBe("https://calendar.google.com/x");
    expect(await screen.findByRole("status")).toHaveTextContent("Opening Google Calendar");
  });
});
