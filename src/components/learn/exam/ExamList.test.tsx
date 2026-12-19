// @vitest-environment jsdom
// The Exams page (founder, 2026-12-18): the next exam with when it opens, a card for each exam taken,
// one row for the exams beyond the plan, and the Saturday rule said once. Invented scores only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ExamList as Data, ExamListItem } from "@/lib/exams/service";

const actions = vi.hoisted(() => ({
  actionExamList: vi.fn(),
  actionExamReset: vi.fn(),
  actionExamTestSwitch: vi.fn(),
}));
vi.mock("@/app/learn/exam-actions", () => actions);
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));

import { ExamList } from "./ExamList";

const WED = new Date("2026-12-23T17:00:00Z"); // a Wednesday, 11 am in Chicago
const ZONE = "America/Chicago";

function exams(done: number, limit: number): ExamListItem[] {
  return [99, ...Array.from({ length: 20 }, (_, i) => i + 1)].map((form) => {
    const taken = form === 99 || form <= done;
    return {
      form,
      status: taken ? "done" : form > limit ? "upgrade" : form === done + 1 ? "next" : "later",
      total: taken ? 1200 : null,
      reading: taken ? 590 : null,
      math: taken ? 610 : null,
      level: form === 99 ? null : form % 2 ? "standard" : "hard",
      completedAt: taken ? "2026-12-19T20:00:00Z" : null,
    };
  });
}

function data(over: Partial<Data> & { done: number; limit: number }): Data {
  const { done, limit, ...rest } = over;
  return {
    exams: exams(done, limit),
    next: done + 1,
    window: {
      open: false,
      opensAt: "2026-12-26T12:00:00Z",
      closesAt: "2026-12-27T06:00:00Z",
      zone: ZONE,
      anyDay: false,
    },
    zoneKnown: true,
    passes: 0,
    opensWith: null,
    access: { testSwitch: false, planId: limit === 20 ? "pro" : "practice", limit },
    running: null,
    ...rest,
  };
}

function show(list: Data) {
  actions.actionExamList.mockResolvedValue({ ok: true, value: list });
  return render(<ExamList canTest={false} initial={list} />);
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
  it("names the next exam, its level and length, and counts down to Saturday", () => {
    show(data({ done: 3, limit: 5 }));
    const hero = screen.getByRole("region", { name: "Full-length exam 4" });
    expect(hero.textContent).toContain("Exam 4");
    expect(hero.textContent).toContain("Hard");
    expect(hero.textContent).toContain("2 h 14 min");
    expect(hero.textContent).toContain("98 questions");
    expect(hero.textContent).toContain("10-minute break");
    expect(hero.textContent).toContain("Saturdays · 6 am to midnight");
    expect(hero.textContent).toContain("Saturday, Dec 26");
    expect(screen.getByRole("timer").getAttribute("aria-label")).toBe("Opens in 2 days 19 h");
    // closed, and no pass: it says when it opens and where a pass comes from; nothing starts it
    expect(hero.textContent).toContain("Opens Saturday at 6:00 am");
    expect(screen.getByRole("link", { name: "Get an Exam pass" }).getAttribute("href")).toBe(
      "/dashboard/student?page=rewards"
    );
    expect(screen.queryByRole("link", { name: /Start/ })).toBeNull();
  });

  it("starts the exam on Saturday", () => {
    show(
      data({
        done: 3,
        limit: 20,
        opensWith: "window",
        window: {
          open: true,
          opensAt: "2026-12-19T12:00:00Z",
          closesAt: "2026-12-24T06:00:00Z",
          zone: ZONE,
          anyDay: false,
        },
      })
    );
    expect(screen.getByRole("link", { name: "Start Exam 4" }).getAttribute("href")).toBe(
      "/learn/exam/4"
    );
    expect(screen.getByText("Open today")).toBeTruthy();
    // Pro has all twenty: no locked row
    expect(screen.queryByRole("region", { name: "Exams on a larger plan" })).toBeNull();
  });

  it("offers an Exam pass the student holds", () => {
    show(data({ done: 3, limit: 5, opensWith: "pass", passes: 2 }));
    expect(screen.getByRole("link", { name: "Use an Exam pass" }).getAttribute("href")).toBe(
      "/learn/exam/4"
    );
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

  it("asks for a plan when the next exam is beyond it, and says nothing of a countdown", () => {
    show(data({ done: 5, limit: 5 }));
    expect(screen.queryByRole("timer")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "See Pro" }));
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("says the Saturday rule once", () => {
    const first = show(data({ done: 3, limit: 5 }));
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Got it", hidden: true }));
    first.unmount();
    show(data({ done: 3, limit: 5 }));
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
  });

  it("leaves Saturday out for the placement exam, which opens any day", () => {
    const list = data({ done: 0, limit: 5, opensWith: "window" });
    list.exams = list.exams.map((e) =>
      e.form === 99
        ? { ...e, status: "next", total: null, reading: null, math: null, completedAt: null }
        : e.form === 1
          ? { ...e, status: "later" }
          : e
    );
    list.next = 99;
    list.window.anyDay = true;
    show(list);
    expect(screen.getByRole("link", { name: "Start the placement exam" })).toBeTruthy();
    expect(screen.queryByText("Saturdays · 6 am to midnight")).toBeNull();
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
  });
});
