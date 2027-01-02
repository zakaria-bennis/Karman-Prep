// @vitest-environment jsdom
// Setting up many students' sessions in a row, and canceling a weekly one with the weeks after it. Made-up people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RosterStudent, TutorData, TutorSession } from "@/lib/tutor-portal/types";

const { add, cancel, mails, move, missed, fits, refresh } = vi.hoisted(() => ({
  move: vi.fn(),
  missed: vi.fn(),
  fits: vi.fn(),
  refresh: vi.fn(),
  add: vi.fn(),
  cancel: vi.fn(),
  mails: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("./useQuietRefresh", () => ({ useQuietRefresh: () => refresh }));
vi.mock("./own-session-actions", () => ({
  actionAddOwnSession: add,
  actionCancelOwnSession: cancel,
  actionOwnMails: mails,
  actionOwnSessionFits: fits,
  actionOwnNoShow: missed,
  actionMoveOwnSession: move,
}));
vi.mock("./booking-actions", () => ({ actionCancelSession: vi.fn() }));
vi.mock("./CalendarLine", () => ({ CalendarLine: () => null }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("./AttendSheet", () => ({ AttendSheet: () => null }));

import { Said } from "./keptFocus";
import { AddSession } from "./OwnSession";
import Schedule from "./Schedule";
import { TutorProvider } from "./tutorData";

const student = (n: string) =>
  ({
    id: `u-${n}`,
    clerkId: `c-${n}`,
    name: `${n} Test`,
    first: n,
    testDate: null,
  }) as RosterStudent;
const roster = ["Leo", "Mia", "Noa", "Ida"].map(student);
const DAY = 86_400_000;
const session = (id: string, who: string, days: number): TutorSession =>
  ({
    id,
    kind: "own",
    who: `${who} Test`,
    studentId: `u-${who}`,
    cohortId: null,
    // noon, by the reader's clock
    start: new Date(new Date().setHours(12, 0, 0, 0) + days * DAY).toISOString(),
    end: new Date(new Date().setHours(13, 0, 0, 0) + days * DAY).toISOString(),
    minutes: 60,
    status: "scheduled",
    noteSent: false,
    joinUrl: null,
  }) as unknown as TutorSession;
const data = (sessions: TutorSession[]) =>
  ({
    kind: "affiliate",
    readOnly: false,
    now: new Date().toISOString(),
    students: roster,
    classes: [],
    sessions,
    seats: null,
  }) as unknown as TutorData;

const hush = { student: false, parents: "off" };
beforeEach(() => {
  add.mockResolvedValue({ ok: true, value: 8 });
  fits.mockResolvedValue(null);
  mails.mockResolvedValue({
    ok: true,
    value: { added: hush, canceled: hush, missed: hush, moved: hush },
  });
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "");
  vi.clearAllMocks();
});

const choose = (who: string) =>
  fireEvent.change(screen.getByLabelText("Student"), { target: { value: `c-${who}` } });

describe("adding sessions one after another", () => {
  it("starts on who it is for, with nobody chosen, and goes back there once one is added", async () => {
    // tomorrow at seven is taken: the time after the one added is not offered again
    const on = (h: number) => new Date(new Date().setHours(h, 0, 0, 0) + DAY).toISOString();
    render(
      <TutorProvider data={data([{ ...session("seven", "Mia", 1), start: on(19), end: on(20) }])}>
        <AddSession open students={roster} onGo={vi.fn()} onClose={vi.fn()} />
      </TutorProvider>
    );
    const who = screen.getByLabelText("Student") as HTMLSelectElement;
    await waitFor(() => expect(who).toHaveFocus());
    expect(who.value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Add session" }));
    expect(screen.getByText("Pick a student.")).toBeTruthy();
    expect(add).not.toHaveBeenCalled();
    choose("Leo");
    const press = screen.getByRole("button", { name: "Add session" });
    press.focus();
    fireEvent.click(press);
    await screen.findByText(/^Leo Test: 8 sessions/);
    expect(who).toHaveFocus();
    expect((screen.getByLabelText("Starts") as HTMLInputElement).value).toBe("20:00");
  });

  it("says what was added, and goes on to the next student with nothing ahead, right after it", async () => {
    const close = vi.fn();
    render(
      <TutorProvider data={data([session("s1", "Mia", 2)])}>
        <AddSession open students={roster} onGo={vi.fn()} onClose={close} />
      </TutorProvider>
    );
    choose("Leo");
    fireEvent.click(screen.getByRole("button", { name: "Add session" }));
    await screen.findByText(/^Leo Test: 8 sessions, every \w+ from \w+ \d+, 6:00 PM\.$/);
    expect(close).not.toHaveBeenCalled();
    // Mia meets already
    expect((screen.getByLabelText("Student") as HTMLSelectElement).value).toBe("c-Noa");
    expect((screen.getByLabelText("Starts") as HTMLInputElement).value).toBe("19:00");
    fireEvent.click(screen.getByRole("button", { name: "Add session" }));
    await screen.findByText(/^Noa Test/);
    expect((screen.getByLabelText("Student") as HTMLSelectElement).value).toBe("c-Ida");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(close).toHaveBeenCalled();
  });

  it("opens on a time that is free every week, and says nothing is wrong", async () => {
    const clash = (days: number) => {
      const on = (h: number) =>
        new Date(new Date().setHours(h, 0, 0, 0) + days * DAY).toISOString();
      return { ...session(`six-${days}`, "Mia", days), start: on(18), end: on(19) };
    };
    render(
      <TutorProvider data={data([clash(8)])}>
        <AddSession open students={roster} onGo={vi.fn()} onClose={vi.fn()} />
      </TutorProvider>
    );
    expect((screen.getByLabelText("Starts") as HTMLInputElement).value).toBe("19:00");
  });

  it("adds a day that has passed once, and says what each week that has passed asks for", async () => {
    const show = (n: number) => {
      const d = new Date(Date.now() + n * DAY);
      const two = (x: number) => String(x).padStart(2, "0");
      fireEvent.change(screen.getByLabelText("Day"), {
        target: { value: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` },
      });
    };
    render(
      <TutorProvider data={data([])}>
        <AddSession open students={[roster[0]]} onGo={vi.fn()} onClose={vi.fn()} />
      </TutorProvider>
    );
    const weeks = () => screen.getByRole("switch");
    expect(weeks()).toBeChecked();
    expect(screen.queryByText(/passed/)).toBeNull();
    show(-10);
    expect(weeks()).not.toBeChecked();
    expect(screen.getByText("This one has passed. You'll write its status.")).toBeTruthy();
    fireEvent.click(weeks());
    expect(
      screen.getByText("2 of these have passed. You'll write a status for each.")
    ).toBeTruthy();
    fireEvent.click(weeks());
    fireEvent.click(screen.getByRole("button", { name: "Add session" }));
    await waitFor(() =>
      expect(add).toHaveBeenCalledWith(expect.objectContaining({ weekly: false }))
    );
    show(3);
    expect(screen.queryByText(/passed/)).toBeNull();
  });

  it("stays and says what was added with one student too, in view, and the page reads them again", async () => {
    const [close, added] = [vi.fn(), vi.fn()];
    /** What was brought into view. */
    const shown = vi.fn((_: Element) => undefined);
    Element.prototype.scrollIntoView = function (this: Element) {
      shown(this);
    };
    render(
      <TutorProvider data={data([])}>
        <AddSession open students={[roster[0]]} onGo={vi.fn()} onClose={close} onAdded={added} />
      </TutorProvider>
    );
    expect(await screen.findByText(/We don't email Leo or the parents about it/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add session" }));
    const news = await screen.findByText(/^Leo Test: 8 sessions, every \w+ from/);
    expect(added).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
    await waitFor(() => expect(shown.mock.lastCall?.[0].contains(news)).toBe(true));
    expect(screen.getByRole("button", { name: "Done" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(close).toHaveBeenCalledOnce();
  });
});

it("names no SAT for a weekly session begun after it, and a refusal stands alone", async () => {
  const sat = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
  const two = [{ ...roster[0], testDate: sat(20) }, roster[1]];
  render(
    <TutorProvider data={data([])}>
      <AddSession open students={two} onGo={vi.fn()} onClose={vi.fn()} />
    </TutorProvider>
  );
  choose("Leo");
  expect(screen.getByRole("switch", { name: "Every week until the SAT" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Day"), { target: { value: sat(30) } });
  expect(screen.getByRole("switch", { name: "Every week for 8 weeks" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
  await screen.findByText(/^Leo Test: 8 sessions/);
  add.mockResolvedValue({ ok: false, error: "The session wasn't saved. Try again." });
  fireEvent.click(screen.getByRole("button", { name: "Add session" }));
  await screen.findByText("The session wasn't saved. Try again.");
  expect(screen.queryByText(/^Leo Test: 8 sessions/)).toBeNull();
});

it("says on an empty Schedule that a student comes first, with the way to share the code", async () => {
  const go = vi.fn();
  const show = (students: RosterStudent[]) =>
    render(
      <TutorProvider data={{ ...data([]), students }}>
        <Schedule onGo={go} />
      </TutorProvider>
    );
  show([]);
  expect(await screen.findByText("No students yet")).toBeTruthy();
  expect(screen.queryByText(/Sessions you add show here/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Share your code" }));
  expect(go).toHaveBeenCalledWith({ page: "code" });
  cleanup();
  show(roster);
  expect(await screen.findByText(/Sessions you add show here/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Share your code" })).toBeNull();
});

describe("one session on Schedule", () => {
  const show = async (one: TutorSession, ...more: TutorSession[]) => {
    render(
      <TutorProvider data={data([one, ...more])}>
        <Schedule onGo={vi.fn()} />
      </TutorProvider>
    );
    await screen.findByRole("heading", { level: 2 });
    for (const turn of ["The week after", "The week before", "The week before"])
      if (!screen.queryByText("Leo Test"))
        fireEvent.click(screen.getByRole("button", { name: turn }));
    fireEvent.click(screen.getByText("Leo Test"));
  };
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  it("says which one before it is canceled or marked as missed", async () => {
    await show(session("a", "Leo", 1));
    const when = screen.getByText(/, 12:00 PM to 1:00 PM$/).textContent!;
    press("Cancel session");
    expect(screen.getByText(when)).toBeTruthy();
    cleanup();
    await show(session("held", "Leo", -1));
    const then = screen.getByText(/, 12:00 PM to 1:00 PM$/).textContent!;
    press("Leo didn't come");
    expect(screen.getByText(then)).toBeTruthy();
  });

  it("says that nobody is emailed when one that has begun is canceled", async () => {
    const all = { student: true, parents: "sent" };
    mails.mockResolvedValue({
      ok: true,
      value: { added: all, canceled: all, missed: all, moved: all },
    });
    const line = "We don't email Leo or the parents about it, so tell them yourself.";
    const start = Date.now() - 10 * 60_000;
    const on = { start: new Date(start).toISOString(), end: new Date(start + 36e5).toISOString() };
    await show({ ...session("on", "Leo", 0), ...on });
    press("Cancel session");
    expect(screen.getByText((words) => words.includes(line))).toBeTruthy();
    cleanup();
    await show(session("a", "Leo", 1));
    press("Cancel session");
    await screen.findByText(/Leo and the parents get an email about it/);
    expect(screen.queryByText((words) => words.includes(line))).toBeNull();
  });

  it("reads the sessions again when this one was changed on another page", async () => {
    const gone = "That session wasn't found.";
    cancel.mockResolvedValue({ ok: false, error: gone });
    await show(session("a", "Leo", 1));
    press("Cancel session");
    press("Cancel session");
    await screen.findByText(gone);
    expect(refresh).toHaveBeenCalledOnce();
    press("Keep session");
    fits.mockResolvedValue(gone);
    press("Move session");
    fireEvent.change(screen.getByLabelText("New time"), { target: { value: "15:00" } });
    await screen.findByText(gone);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("says before a move who is emailed, and who the tutor still has to tell", async () => {
    const is = { added: hush, canceled: hush, missed: hush };
    const moved = { student: true, parents: "none" };
    mails.mockResolvedValue({ ok: true, value: { ...is, moved } });
    await show(session("a", "Leo", 1));
    press("Move session");
    await screen.findByText(
      "Leo gets an email about it. No parents' email is saved, so tell the parents yourself."
    );
    expect(screen.queryByText(/and the parents get an email/)).toBeNull();
  });

  it.each([
    [1, "3:00 PM.", false],
    [2, "3:00 PM. 1 later week moved too.", true],
    [8, "3:00 PM. 7 later weeks moved too.", true],
  ])("says how many of the later weeks moved with it: %i in all", async (moved, end, too) => {
    move.mockResolvedValue({ ok: true, value: { moved, told: hush, zoomLate: false } });
    await show(session("a", "Leo", 1), session("b", "Leo", 8));
    press("Move session");
    if (too) fireEvent.click(screen.getByRole("switch", { name: "Move the later weeks too" }));
    fireEvent.change(screen.getByLabelText("New time"), { target: { value: "15:00" } });
    press("Move session");
    const line = (await screen.findAllByText(/^Moved to/))[0].textContent!;
    expect(line.endsWith(`, ${end}`)).toBe(true);
  });

  it("counts a quarter of an hour as it is", async () => {
    render(
      <TutorProvider
        data={data([
          { ...session("a", "Leo", 0), minutes: 75 },
          { ...session("b", "Mia", 0), minutes: 60 },
        ])}
      >
        <Schedule onGo={vi.fn()} />
      </TutorProvider>
    );
    expect(await screen.findByText("2 sessions, 2h 15m")).toBeTruthy();
  });
});

describe("a weekly session on Schedule", () => {
  const weeks = [session("a", "Leo", 1), session("b", "Leo", 8), session("far", "Leo", 71)];
  const open = async (all = weeks, turn = "The week after") => {
    render(
      <TutorProvider data={data(all)}>
        <Schedule onGo={vi.fn()} />
        <Said />
      </TutorProvider>
    );
    // tomorrow may be next week
    for (let i = 0; i < 2 && !screen.queryByText("Leo Test"); i++)
      fireEvent.click(await screen.findByRole("button", { name: turn }));
    fireEvent.click(screen.getByText("Leo Test"));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel session" }));
  };

  it("is canceled alone, or with the weeks after it", async () => {
    cancel.mockResolvedValue({ ok: true, value: ["a", "b", "far"] });
    await open();
    expect(screen.getByText(/Your other weeks together stay/)).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Cancel the later weeks too" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel 3 sessions" }));
    await waitFor(() =>
      expect(cancel).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: "a",
          from: weeks[0].start,
          count: 3,
          following: true,
        })
      )
    );
    await waitFor(() => expect(screen.queryByText("Leo Test")).toBeNull());
    expect(screen.getByText("3 sessions canceled.")).toBeTruthy();
  });

  it("offers no later weeks once it has been held", async () => {
    cancel.mockResolvedValue({ ok: true, value: ["held"] });
    await open([session("held", "Leo", -8), session("b", "Leo", 13)], "The week before");
    expect(screen.queryByRole("switch")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel session" }));
    await waitFor(() =>
      expect(cancel).toHaveBeenLastCalledWith(
        expect.objectContaining({ sessionId: "held", count: 1, following: false })
      )
    );
  });

  it("is reached however far ahead it was set", async () => {
    render(
      <TutorProvider data={data(weeks)}>
        <Schedule onGo={vi.fn()} />
      </TutorProvider>
    );
    const on = await screen.findByRole("button", { name: "The week after" });
    let steps = 0;
    while (!(on as HTMLButtonElement).disabled && steps < 60) {
      fireEvent.click(on);
      steps += 1;
    }
    expect(steps).toBeGreaterThanOrEqual(10);
    expect(steps).toBeLessThanOrEqual(11);
    expect(screen.getByText("Leo Test")).toBeTruthy();
  });
});

describe("a weekly session from the night the clocks skip its hour", () => {
  const was = process.env.TZ;
  afterEach(() => {
    process.env.TZ = was;
    vi.useRealTimers();
  });
  it("is sent with the hour that was picked, and says which day alone is an hour on", async () => {
    process.env.TZ = "America/Chicago";
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-03-10T18:00:00Z") });
    render(
      <TutorProvider data={data([])}>
        <AddSession open students={roster} onGo={vi.fn()} onClose={vi.fn()} />
      </TutorProvider>
    );
    choose("Leo");
    fireEvent.change(screen.getByLabelText("Day"), { target: { value: "2027-03-14" } });
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "02:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Add session" }));
    await screen.findByText(
      "Leo Test: 8 sessions, every Sunday from March 14, 2:30 AM. The first is at 3:30 AM: the clocks change that night."
    );
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ start: "2027-03-14T08:30:00.000Z", picked: "02:30" })
    );
  });
  it("names the night when it is not the first", async () => {
    process.env.TZ = "America/Chicago";
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-03-03T18:00:00Z") });
    render(
      <TutorProvider data={data([])}>
        <AddSession open students={roster} onGo={vi.fn()} onClose={vi.fn()} />
      </TutorProvider>
    );
    choose("Leo");
    fireEvent.change(screen.getByLabelText("Day"), { target: { value: "2027-03-07" } });
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "02:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Add session" }));
    await screen.findByText(
      "Leo Test: 8 sessions, every Sunday from March 7, 2:30 AM. The one on March 14 is at 3:30 AM: the clocks change that night."
    );
  });
});

describe("half past midnight on the night the clocks go back", () => {
  const was = process.env.TZ;
  afterEach(() => {
    process.env.TZ = was;
    vi.useRealTimers();
  });
  it("a new session is offered for tomorrow, not for today", () => {
    process.env.TZ = "America/Chicago";
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-01T05:30:00Z") });
    render(
      <TutorProvider data={data([])}>
        <AddSession open students={roster} onGo={vi.fn()} onClose={vi.fn()} />
      </TutorProvider>
    );
    expect((screen.getByLabelText("Day") as HTMLInputElement).value).toBe("2026-11-02");
  });
});

describe("the week it was left at", () => {
  const draw = () =>
    render(
      <TutorProvider data={data([session("a", "Leo", 21)])}>
        <Schedule onGo={vi.fn()} />
      </TutorProvider>
    );
  const at = () => screen.getByRole("heading", { level: 2 }).textContent;
  it("is there again after Back, and a new visit opens on this one", () => {
    const { unmount } = draw();
    const now = at();
    for (let i = 0; i < 3; i++)
      fireEvent.click(screen.getByRole("button", { name: "The week after" }));
    const there = at();
    expect(there).not.toBe(now);
    unmount();
    // the browser gives the page its own place in the history back
    const place = window.history.state;
    window.history.replaceState(null, "");
    draw();
    expect(at()).toBe(now);
    cleanup();
    window.history.replaceState(place, "");
    draw();
    expect(at()).toBe(there);
  });
});
