// @vitest-environment jsdom
// Data audit review, 2026-12-04: the exam's autosave on a timer. A failed save keeps the answers
// unsaved and the next tick sends them again; a tick is skipped while a save is still on its way;
// Exit waits for the last save and retries once; an answer this tab kept that the server does not
// hold is sent, never left empty. The quiz screen is a stub with two buttons. Invented ids only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: { onSelectAnswer(id: string, a: string): void; onExit(): void }) => (
    <div>
      <button type="button" onClick={() => p.onSelectAnswer(QID, "B")}>
        pick
      </button>
      <button type="button" onClick={() => p.onExit()}>
        exit
      </button>
    </div>
  ),
}));

import { ExamModule } from "./ExamModule";
import { saveWorkspaces, emptyWorkspace } from "@/lib/quiz/workspace";

const QID = "00000000-0000-4000-8000-000000000001";
const SITTING = "00000000-0000-4000-8000-0000000000aa";
const view = {
  key: "rw1",
  section: "rw",
  number: 1,
  title: "Reading and Writing",
  questions: [{ id: QID }],
  saved: {},
  deadline: new Date(Date.now() + 3_600_000).toISOString(),
  seconds: 1920,
} as never;

const show = (onSave: (a: { questionId: string; answer: string | null }[]) => Promise<void>) =>
  render(
    <ExamModule
      sittingId={SITTING}
      module={view}
      serverNow={new Date().toISOString()}
      onSave={onSave}
      onSubmit={vi.fn()}
    />
  );
const tick = () => act(async () => void (await vi.advanceTimersByTimeAsync(15_000)));
const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));

beforeEach(() => {
  vi.useFakeTimers();
  nav.push.mockReset();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the exam's autosave", () => {
  it("a failed save keeps the answers unsaved, and the next tick sends them again", async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(undefined);
    show(onSave);
    fireEvent.click(screen.getByText("pick"));
    await tick();
    expect(onSave).toHaveBeenCalledTimes(1);
    await tick();
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave.mock.calls[1][0]).toEqual([
      expect.objectContaining({ questionId: QID, answer: "B" }),
    ]);
    // saved now: nothing more to send
    await tick();
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it("a save still on its way is never overtaken by the next tick", async () => {
    let done = () => undefined as void;
    const onSave = vi.fn(() => new Promise<void>((r) => (done = r)));
    show(onSave);
    fireEvent.click(screen.getByText("pick"));
    await tick();
    fireEvent.click(screen.getByText("pick"));
    await tick();
    expect(onSave).toHaveBeenCalledTimes(1);
    done();
    await tick();
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it("Exit waits for the last save and retries once before leaving", async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(undefined);
    show(onSave);
    fireEvent.click(screen.getByText("pick"));
    fireEvent.click(screen.getByText("exit"));
    await flush();
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(nav.push).toHaveBeenCalledWith("/learn/tests");
  });

  it("an answer this tab kept, which the server does not hold, is sent", async () => {
    saveWorkspaces(`${SITTING}:rw1`, { [QID]: { ...emptyWorkspace(), answer: "C" } });
    const onSave = vi.fn().mockResolvedValue(undefined);
    show(onSave);
    await tick();
    expect(onSave.mock.calls[0][0]).toEqual([
      expect.objectContaining({ questionId: QID, answer: "C" }),
    ]);
  });
});
