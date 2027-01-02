// @vitest-environment jsdom
// A real Private session is never closed by the page: joining is kept only on the device, so a
// reload or a second device read "not joined" and marked a running session Missed (sweep,
// 2026-12-09). Join stays open until the session ends; the design page keeps its own rule.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  links: null as Promise<unknown> | null,
  ...{ real: true, miss: vi.fn(), join: vi.fn(), chat: vi.fn() },
}));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn(), set: vi.fn() } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/app/dashboard/calendar-feed-actions", () => ({
  getCalendarFeedLinks: () => h.links,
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

import { Next, Past, SyncOffer, squares } from "./ScheduleBits";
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

const LINKS = { webcalUrl: "webcal://k.test/x.ics", googleUrl: "https://calendar.google.com/x" };
beforeEach(() => void (h.links = Promise.resolve(LINKS)));
afterEach(() => {
  cleanup();
  h.miss.mockClear();
  h.join.mockClear();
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

describe("a session that was joined", () => {
  it("keeps Join beside the time it ends, for a call that dropped", () => {
    h.real = true;
    const joined = { ...session, joined: true };
    render(<Next account={account} session={joined} now={now} onMove={() => {}} onChat={h.chat} />);
    expect(document.body.textContent).toMatch(/In session until/);
    expect(screen.getByRole("button", { name: "Join" })).toBeEnabled();
  });

  it("before it starts, says when it starts and not that it is on", () => {
    h.real = true;
    const joined = { ...session, joined: true };
    const early = START - 4 * MIN;
    render(
      <Next account={account} session={joined} now={early} onMove={() => {}} onChat={h.chat} />
    );
    expect(document.body.textContent).toMatch(/Starts in 4 min/);
    expect(document.body.textContent).not.toMatch(/In session/);
    cleanup();
    render(
      <Next account={account} session={joined} now={START} onMove={() => {}} onChat={h.chat} />
    );
    expect(document.body.textContent).toMatch(/In session until/);
    expect(document.body.textContent).not.toMatch(/Starts in/);
  });

  it("opens once on a double tap, and again for a call that dropped", () => {
    h.real = true;
    const opened = vi.spyOn(window, "open").mockReturnValue(null);
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    render(
      <Next account={account} session={session} now={now} onMove={() => {}} onChat={h.chat} />
    );
    const join = screen.getByRole("button", { name: "Join" });
    join.click();
    clock.mockReturnValue(now + 300);
    join.click();
    expect(opened).toHaveBeenCalledOnce();
    clock.mockReturnValue(now + 20_000);
    join.click();
    expect(opened).toHaveBeenCalledTimes(2);
    clock.mockRestore();
    opened.mockRestore();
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

  it("a past one opens on its recording, with the way to Homework, and nothing written for the parents", () => {
    h.real = true;
    const homework = vi.fn();
    const recording = { id: "r1", state: "making" as const, until: "2027-04-05T23:00:00Z" };
    render(<Past session={{ ...session, recording }} onDone={() => {}} onHomework={homework} />);
    expect(document.body.textContent).toMatch(/The recording is being made\..*Open Homework/);
    expect(document.body.textContent).not.toMatch(/status|parents/i);
    screen.getByRole("button", { name: "Open Homework" }).click();
    expect(homework).toHaveBeenCalledOnce();
  });

  const screenIs = (wide: boolean) =>
    (window.matchMedia = ((q: string) => ({
      matches: wide,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as never);

  it("offers their calendar with the account's own link", async () => {
    h.real = true;
    screenIs(true);
    const opened = vi.spyOn(window, "open").mockReturnValue(null);
    render(<SyncOffer sync="ask" />);
    const google = screen.getByRole("button", { name: /Google Calendar/ });
    await waitFor(() => expect(google).toBeEnabled());
    google.click();
    expect(opened.mock.calls[0][0]).toBe("https://calendar.google.com/x");
    expect(await screen.findByRole("status")).toHaveTextContent("Opening Google Calendar");
  });

  it.each([true, false])(
    "has its place from the first, in the page's own flow (wide: %s)",
    (wide) => {
      h.real = true;
      screenIs(wide);
      h.links = new Promise(() => {});
      document.body.className = "kp-shell";
      const { container } = render(<SyncOffer sync="ask" />);
      expect(container).toHaveTextContent("Add sessions to your calendar");
      expect(screen.getByRole("button", { name: /Apple Calendar/ })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Not now" })).toBeEnabled();
    }
  );
});

describe("the hour squares", () => {
  it("never splits one: a last half hour is a square of its own, beside the free ones", () => {
    const drawn = (left: number, used: number, booked = 0) =>
      squares(left, booked, used)
        .map((kind) => kind[0])
        .join("");
    expect(drawn(3, 2)).toBe("uulll");
    expect(drawn(2.5, 2.5)).toBe("uuhll");
    expect(drawn(0.5, 4.5)).toBe("uuuuh");
    expect(drawn(0, 5)).toBe("uuuuu");
    // nothing beside the half hour to make a whole of
    expect(drawn(2.5, 0)).toBe("hll");
    expect(drawn(2, 0.5)).toBe("ull");
  });

  it("tells an hour that is booked from one that is used", () => {
    const drawn = squares(2, 1, 3).map((kind) => kind);
    expect(drawn).toEqual(["used", "used", "used", "booked", "left", "left"]);
    expect(squares(0.5, 1, 3.5)).toEqual(["used", "used", "used", "booked", "half"].concat([]));
    expect(squares(0, 2, 0)).toEqual(["booked", "booked"]);
  });
});
