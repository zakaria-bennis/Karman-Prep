// @vitest-environment jsdom
// The Exams page (founder, 2026-12-18): the next exam with when it opens, a card for each exam taken,
// one row for the exams beyond the plan, and the rule for starting one (any day, three per week;
// founder, 2026-12-19) said once. Invented scores only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ExamsPage as Data } from "@/lib/exams/left-to-fix";
import type { ExamListItem } from "@/lib/exams/service";

const actions = vi.hoisted(() => ({
  actionExamList: vi.fn(),
  actionExamReset: vi.fn(),
  actionExamTestSwitch: vi.fn(),
}));
vi.mock("@/app/learn/exam-actions", () => actions);
const player = vi.hoisted(() => ({ play: vi.fn(), closed: () => {} }));
vi.mock("@/app/dashboard/student/_portal/play/usePlay", () => ({
  usePlay: (_: unknown, closed: () => void) => {
    player.closed = closed;
    return { layer: null, play: player.play };
  },
}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));

import { examLevel, formOfShown } from "@/lib/exams/placement";
import { ExamList } from "./ExamList";
import { GivenBy } from "@/components/quiz-flows/given-by";

const confetti = vi.hoisted(() => vi.fn());
vi.mock("@/components/shared/confetti", () => ({ confetti }));

const WED = new Date("2026-12-23T17:00:00Z"); // a Wednesday, 11 am in Chicago
const ZONE = "America/Chicago";

function exams(done: number, limit: number): ExamListItem[] {
  // the numbers here are the ones shown (Exam 1 is the easiest); `form` is the stored exam behind each
  return [99, ...Array.from({ length: 20 }, (_, i) => i + 1)].map((shown) => {
    const form = formOfShown(shown);
    const taken = shown === 99 || shown <= done;
    return {
      form,
      status: taken ? "done" : shown > limit ? "upgrade" : shown === done + 1 ? "next" : "later",
      total: taken ? 1200 : null,
      reading: taken ? 590 : null,
      math: taken ? 610 : null,
      level: examLevel(form),
      completedAt: taken ? "2026-12-19T20:00:00Z" : null,
    };
  });
}

function data(over: Partial<Data> & { done: number; limit: number }): Data {
  const { done, limit, ...rest } = over;
  return {
    exams: exams(done, limit),
    next: formOfShown(done + 1),
    picked: false,
    week: { limit: 3, used: 1, left: 2 },
    hold: null,
    zone: ZONE,
    opensWith: "open",
    access: { testSwitch: false, planId: limit === 20 ? "pro" : "practice", limit },
    running: null,
    fix: null,
    ...rest,
  };
}

function show(list: Data) {
  actions.actionExamList.mockResolvedValue({ ok: true, value: list });
  return render(<ExamList canTest={false} initial={list} asOf={Date.now()} />);
}

beforeEach(() => {
  vi.useFakeTimers({ now: WED, toFake: ["Date", "setInterval", "clearInterval"] });
  window.localStorage.clear();
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("the Exams page", () => {
  it("names the next exam, its level and length, and says it is open with two of three left", () => {
    show(data({ done: 3, limit: 5 }));
    const hero = screen.getByRole("region", { name: "Full-length exam 4" });
    expect(hero.textContent).toContain("Exam 4");
    expect(hero.textContent).toContain("Easy");
    expect(hero.textContent).toContain("2 h 14 min");
    expect(hero.textContent).toContain("98 questions");
    expect(hero.textContent).toContain("10-minute break");
    expect(hero.textContent).toContain("Open today");
    expect(hero.textContent).toContain("2 of 3left this week");
    expect(screen.getByRole("link", { name: "Start Exam 4" }).getAttribute("href")).toBe(
      "/learn/exam/4"
    );
    // nothing counts down while an exam can be started, and a self-study plan has no tutor line
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.queryByText("Scheduled by your tutor")).toBeNull();
  });

  it("marks Easy, Medium and Hard for their colors on the next exam and each one taken, never the placement", () => {
    show(data({ done: 14, limit: 20 }));
    const marked = (word: string) =>
      screen.getAllByText(word).map((e) => e.getAttribute("data-level"));
    expect(marked("Easy")).toEqual(Array(7).fill("easy"));
    expect(marked("Medium")).toEqual(Array(6).fill("medium"));
    // Exam 14, taken, and Exam 15, the next one
    expect(marked("Hard")).toEqual(["hard", "hard"]);
    const placement = screen.getByRole("link", { name: /^Placement/ });
    expect(placement.querySelector("[data-level]")).toBeNull();
  });

  it("says nothing of Saturday or an Exam pass in any state", () => {
    const week = {
      why: "week" as const,
      opensAt: "2026-12-24T22:10:00Z",
      say: "",
    };
    for (const list of [
      data({ done: 3, limit: 5 }),
      data({
        done: 3,
        limit: 5,
        opensWith: null,
        hold: week,
        week: { limit: 3, used: 3, left: 0 },
      }),
      data({ done: 5, limit: 5 }),
    ]) {
      const page = show(list);
      expect(document.body.textContent).not.toMatch(/Saturday|Exam pass|midnight/);
      page.unmount();
    }
  });

  it("with all three started, says when the next one opens and counts down to it", () => {
    show(
      data({
        done: 3,
        limit: 5,
        opensWith: null,
        week: { limit: 3, used: 3, left: 0 },
        hold: { why: "week", opensAt: "2026-12-24T22:10:00Z", say: "" },
      })
    );
    const hero = screen.getByRole("region", { name: "Full-length exam 4" });
    expect(hero.textContent).toContain("Opens Thursday at 4:10 pm");
    expect(hero.textContent).toContain("3 of 3 started this week");
    expect(screen.getByRole("timer").getAttribute("aria-label")).toBe(
      "Opens in 1 day 5 h, Thursday at 4:10 pm"
    );
    expect(screen.getByRole("timer").textContent).toBe("01day05hours10min");
    expect(screen.queryByRole("link", { name: /Start/ })).toBeNull();
  });

  it("reads as open again once the week's hold has passed", () => {
    show(
      data({
        done: 3,
        limit: 5,
        opensWith: null,
        week: { limit: 3, used: 3, left: 0 },
        hold: { why: "week", opensAt: "2026-12-23T16:00:00Z", say: "" },
      })
    );
    expect(screen.getByRole("link", { name: "Start Exam 4" })).toBeTruthy();
    expect(screen.getByText("1 of 3")).toBeTruthy();
  });

  it("says the tutor scheduled the exam only when the tutor chose it", () => {
    const cohort = { testSwitch: false, planId: "cohort", limit: 20 } as const;
    const plain = show(data({ done: 3, limit: 20, access: cohort }));
    expect(screen.queryByText("Scheduled by your tutor")).toBeNull();
    plain.unmount();
    show(data({ done: 3, limit: 20, access: cohort, picked: true }));
    expect(screen.getByText("Scheduled by your tutor")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Start Exam 4" })).toBeTruthy();
    // Cohort has all twenty: no locked row
    expect(screen.queryByRole("region", { name: "Exams on a larger plan" })).toBeNull();
  });

  it("holds a Cohort student's exam on a class day and says when it opens", () => {
    show(
      data({
        done: 3,
        limit: 20,
        opensWith: null,
        access: { testSwitch: false, planId: "cohort", limit: 20 },
        hold: { why: "session", kind: "class", opensOn: "2026-12-24", say: "" },
      })
    );
    const hero = screen.getByRole("region", { name: "Full-length exam 4" });
    expect(hero.textContent).toContain("Opens tomorrow");
    expect(hero.textContent).toContain("Class today");
    expect(hero.textContent).toContain("2 of 3left this week");
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.queryByRole("link", { name: /Start/ })).toBeNull();
  });

  it("shows each exam taken with its score, newest first, and one row for the locked ones", () => {
    show(data({ done: 3, limit: 5 }));
    const cards = screen.getAllByRole("listitem").filter((li) => li.querySelector("a[href]"));
    expect(cards.map((c) => c.querySelector("a")?.getAttribute("href"))).toEqual([
      "/learn/exam/3",
      "/learn/exam/2",
      "/learn/exam/1",
      "/learn/exam/99",
    ]);
    expect(cards[0].textContent).toContain("1200");
    expect(cards[0].textContent).toContain("Reading");
    expect(cards[0].textContent).toContain("590");
    expect(cards[3].textContent).toContain("Placement");
    const locked = screen.getByRole("region", { name: "Exams on a larger plan" });
    expect(locked.textContent).toContain("Exams 6 to 20");
    expect(screen.queryByText("Upgrade to Pro")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "See Pro" }));
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("asks for a plan when the next exam is beyond it, and says nothing of the week", () => {
    show(data({ done: 5, limit: 5 }));
    expect(screen.queryByText("left this week")).toBeNull();
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "See Pro" }));
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it.each(["school", "tutor"] as const)(
    "sells nothing to a student whose %s gives them Karman, and says what their plan includes",
    (who) => {
      const list = data({ done: 5, limit: 5 });
      actions.actionExamList.mockResolvedValue({ ok: true, value: list });
      render(
        <GivenBy who={who}>
          <ExamList canTest={false} initial={list} asOf={WED.getTime()} />
        </GivenBy>
      );
      expect(screen.queryByRole("button", { name: "See Pro" })).toBeNull();
      expect(screen.getByText("Locked")).toBeTruthy();
      expect(screen.getByText(/includes 20 full-length exams$/)).toBeTruthy();
    }
  );

  it("says the rule for starting an exam once", () => {
    const first = show(data({ done: 3, limit: 5 }));
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    const card = document.querySelector("dialog");
    expect(card?.textContent).toContain("Full-length exams");
    expect(card?.textContent).toContain("Adaptive");
    expect(card?.textContent).toContain("same algorithm as the SAT");
    expect(card?.textContent).not.toContain("400 to 1600");
    expect(card?.textContent).toContain("Weak skills");
    expect(card?.textContent).toContain("Predicted score");
    expect(card?.textContent).toContain("up to 3 exams per week");
    expect(card?.textContent).not.toContain("7 days");
    fireEvent.click(screen.getByRole("button", { name: "Got it", hidden: true }));
    first.unmount();
    show(data({ done: 3, limit: 5 }));
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
  });

  it("leaves the week out for the placement exam, which is never held back", () => {
    const list = data({ done: 0, limit: 5 });
    list.exams = list.exams.map((e) =>
      e.form === 99
        ? { ...e, status: "next", total: null, reading: null, math: null, completedAt: null }
        : e.form === formOfShown(1)
          ? { ...e, status: "later" }
          : e
    );
    list.next = 99;
    show(list);
    expect(screen.getByRole("link", { name: "Start the placement exam" })).toBeTruthy();
    expect(screen.queryByText("left this week")).toBeNull();
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
    // the exams the plan pays for are on the page before the placement exam is taken (gap G173), and the
    // rest stay behind the bigger plan
    const after = screen.getByRole("region", { name: "Exams after the placement exam" });
    expect(after.textContent).toBe("Exams 1 to 5Open after the placement exam");
    expect(screen.getByRole("region", { name: "Exams on a larger plan" }).textContent).toContain(
      "Exams 6 to 20"
    );
  });
  it("still counts Exam 1 among those after the placement exam while that one is under way", () => {
    const list = data({ done: 0, limit: 5 });
    list.exams = list.exams.map((e) =>
      e.form === 99
        ? { ...e, status: "in-progress", total: null, reading: null, math: null, completedAt: null }
        : e.form === formOfShown(1)
          ? { ...e, status: "next" }
          : e
    );
    list.running = 99;
    list.next = formOfShown(1);
    show(list);
    expect(screen.getByRole("region", { name: "Exams after the placement exam" }).textContent).toBe(
      "Exams 1 to 5Open after the placement exam"
    );
  });
});

describe("every exam taken (gap G33)", () => {
  const over = { done: 20, limit: 20, next: null };

  it("says so with confetti, and opens the mistakes left", () => {
    show(data({ ...over, fix: { form: formOfShown(20), left: 12 } }));
    const banner = screen.getByRole("region", { name: "All exams taken" });
    expect(banner.textContent).toContain("Congratulations, you\u2019ve completed all 20 exams");
    expect(confetti).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Review your mistakes" }));
    expect(player.play).toHaveBeenCalledWith(
      { kind: "review", exam: formOfShown(20) },
      expect.anything()
    );
  });

  it("offers no review when every mistake is put right", () => {
    show(data(over));
    expect(screen.getByRole("region", { name: "All exams taken" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /mistakes/ })).toBeNull();
  });

  it("says nothing of the kind while an exam is left", () => {
    show(data({ done: 19, limit: 20 }));
    expect(screen.queryByRole("region", { name: "All exams taken" })).toBeNull();
    expect(confetti).not.toHaveBeenCalled();
  });
});

describe("a list that did not load (gap G163)", () => {
  it("offers to try again, and shows the list once it is read", async () => {
    actions.actionExamList.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<ExamList canTest={false} initial={null} asOf={Date.now()} />);
    const again = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByRole("alert").textContent).toContain("This didn't load.");
    actions.actionExamList.mockResolvedValue({ ok: true, value: data({ done: 3, limit: 20 }) });
    fireEvent.click(again);
    expect(await screen.findByRole("link", { name: "Start Exam 4" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the list on the page when only reading it again failed", async () => {
    actions.actionExamList.mockResolvedValue({ ok: false, error: "No." });
    render(<ExamList canTest={false} initial={data({ done: 3, limit: 20 })} asOf={Date.now()} />);
    await act(async () => undefined);
    expect(screen.getByRole("link", { name: "Start Exam 4" })).toBeTruthy();
  });
});

describe("the week's exams used up (item 59)", () => {
  const used = {
    done: 3,
    limit: 5,
    week: { limit: 3, used: 3, left: 0 },
    hold: { why: "week" as const, opensAt: "2026-12-24T22:10:00Z", say: "" },
  };

  it("offers what the last exam cost in place of the lock, and starts that exam's review", () => {
    const fix = { form: formOfShown(3), left: 27 };
    show(data({ ...used, fix }));
    const hero = screen.getByRole("region", { name: "Full-length exam 4" });
    expect(hero.textContent).toContain("Until then, from Exam 3");
    expect(hero.textContent).not.toContain("Opens Thursday");
    expect(screen.getByRole("timer")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Fix what cost you the most points: 10 questions, 15 min",
      })
    );
    expect(player.play).toHaveBeenCalledWith({ kind: "review", exam: fix.form }, expect.anything());
  });

  it("names the placement exam in words", () => {
    show(data({ ...used, fix: { form: formOfShown(99), left: 4 } }));
    expect(screen.getByText("Until then, from the placement exam")).toBeTruthy();
  });

  it("counts again when the review closes, and with nothing left to fix says when the exam opens", async () => {
    show(data({ ...used, fix: { form: formOfShown(3), left: 2 } }));
    actions.actionExamList.mockResolvedValue({ ok: true, value: data({ ...used, fix: null }) });
    player.closed();
    expect(await screen.findByText("Opens Thursday at 4:10 pm")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Fix what/ })).toBeNull();
  });

  it("offers nothing once the wait is over: the exam itself is the button", () => {
    const over = { ...used.hold, opensAt: "2026-12-23T16:00:00Z" };
    show(data({ ...used, hold: over, fix: { form: formOfShown(3), left: 27 } }));
    expect(screen.getByRole("link", { name: "Start Exam 4" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Fix what/ })).toBeNull();
  });
});
