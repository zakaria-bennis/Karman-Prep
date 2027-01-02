// @vitest-environment jsdom
// Every way out of a running module asks first, the browser's Back too: on an iPad or a phone it is a swipe from
// the side, and it once left the exam without a word (wave 1, 2027-01-01). And the device's clock, set back while
// there is no connection to ask the server over. The quiz screen is a stub. Invented ids only.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/app/learn/saved-question-actions", () => ({ actionSetBookmark: vi.fn() }));
const shell = vi.hoisted(() => ({ startedAtMs: 0 }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: {
    asking?: React.ReactNode;
    startedAtMs: number;
    onExit(): void;
    onSelectAnswer(id: string, a: string): void;
  }) => {
    shell.startedAtMs = p.startedAtMs;
    return (
      <div>
        {p.asking}
        <button type="button" onClick={p.onExit}>
          exit
        </button>
        <button type="button" onClick={() => p.onSelectAnswer(QID, "B")}>
          pick
        </button>
      </div>
    );
  },
}));

import { ExamModule } from "./ExamModule";

const QID = "00000000-0000-4000-8000-000000000001";
const NOW = Date.parse("2026-12-12T16:10:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const view = {
  key: "rw1",
  section: "rw",
  number: 1,
  title: "Section 1, Module 1: Reading and Writing",
  seconds: 1920,
  deadline: iso(NOW + 1_920_000),
  questions: [{ id: QID }],
  saved: {},
};
const show = (onSave = vi.fn().mockResolvedValue(undefined)) =>
  render(
    <ExamModule
      sittingId="00000000-0000-4000-8000-0000000000aa"
      module={view as never}
      serverNow={iso(NOW)}
      onSave={onSave}
      onLeaving={vi.fn()}
      onSubmit={vi.fn()}
      onAsk={async () => false}
      onClockMoved={() => Promise.reject(new Error("offline"))}
      onLook={async () => true}
    />
  );

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  nav.replace.mockClear();
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/learn/exam/3");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("Back asks before the module is left; the answers are saved first", async () => {
  const onSave = vi.fn().mockResolvedValue(undefined);
  show(onSave);
  fireEvent.click(screen.getByText("pick"));
  // the browser has gone back one step: to the same page, without the mark
  window.history.replaceState(null, "", "/learn/exam/3");
  act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
  expect(screen.getByRole("alertdialog", { name: "Leave this module?" })).toBeTruthy();
  expect(nav.replace).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Keep going"));
  expect(screen.queryByRole("alertdialog")).toBeNull();

  window.history.replaceState(null, "", "/learn/exam/3");
  act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
  fireEvent.click(screen.getByText("Leave"));
  await wait(0);
  expect(onSave.mock.calls.at(-1)![0][0].answer).toBe("B");
  expect(nav.replace).toHaveBeenCalledWith("/learn/tests");
});

it("Exit leaves within a few seconds on a stalled connection", async () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  show(vi.fn(() => new Promise<void>(() => undefined)));
  fireEvent.click(screen.getByText("pick"));
  fireEvent.click(screen.getByText("exit"));
  fireEvent.click(screen.getByText("Leave"));
  await wait(2_900);
  expect(nav.replace).not.toHaveBeenCalled();
  // busy while it waits, so a second press does nothing
  expect((screen.getByText("Leave") as HTMLButtonElement).disabled).toBe(true);
  await wait(200);
  expect(nav.replace).toHaveBeenCalledWith("/learn/tests");
  quiet.mockRestore();
});

it("the clock set back without a connection gives no time, and an answer keeps its real time", async () => {
  const onSave = vi.fn().mockResolvedValue(undefined);
  show(onSave);
  const left = () => shell.startedAtMs + view.seconds * 1000 - Date.now();
  await wait(60_000);
  expect(left()).toBe(1_860_000);
  for (const back of [1_200_000, 600_000]) {
    const before = left();
    vi.setSystemTime(Date.now() - back);
    await wait(1_000);
    expect(Math.abs(left() - before)).toBeLessThanOrEqual(1_000);
  }
  fireEvent.click(screen.getByText("pick"));
  await wait(5_000);
  expect(onSave.mock.calls.at(-1)![0][0].answeredAt).toBe(iso(NOW + 62_000));
});
