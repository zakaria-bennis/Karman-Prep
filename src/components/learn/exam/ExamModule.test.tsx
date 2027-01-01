// @vitest-environment jsdom
// Data audit review, 2026-12-04: the exam's autosave on a timer. A failed save keeps the answers
// unsaved and the next tick sends them again; a tick is skipped while a save is still on its way;
// a save that never answers counts as failed after a few seconds; Exit waits for the last save and
// retries once, for at most a few seconds. The quiz screen is a stub with two buttons (a reload's
// tab answers are reported by the real one, QuizShell.tsx). Invented ids only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: {
    onSelectAnswer(id: string, a: string | null): void;
    onExit(): void;
    onFinish(reason?: "time"): void;
    onSignals(s: { items: object[] }): void;
    exiting?: boolean;
    feedback?: React.ReactNode;
    saved?: Record<string, string>;
    onToggleBookmark(id: string, on: boolean): Promise<unknown>;
  }) => (
    <div>
      <p data-testid="marks">{Object.keys(p.saved ?? {}).length}</p>
      <button type="button" onClick={() => void p.onToggleBookmark(QID, true).catch(() => {})}>
        mark
      </button>
      <button type="button" onClick={() => void p.onToggleBookmark(QID, false).catch(() => {})}>
        unmark
      </button>
      <button type="button" onClick={() => p.onSelectAnswer(QID, "B")}>
        pick
      </button>
      <button type="button" onClick={() => p.onSelectAnswer(QID, null)}>
        clear
      </button>
      {p.feedback}
      <button type="button" disabled={p.exiting} onClick={() => p.onExit()}>
        exit
      </button>
      <button type="button" onClick={() => p.onFinish()}>
        submit
      </button>
      <button type="button" onClick={() => p.onFinish("time")}>
        time runs out
      </button>
      <button type="button" onClick={() => p.onSignals({ items: [SIGNALS] })}>
        signals
      </button>
    </div>
  ),
}));

const setBookmark = vi.hoisted(() => vi.fn(async (_: { on: boolean }) => ({})));
vi.mock("@/app/learn/saved-question-actions", () => ({ actionSetBookmark: setBookmark }));

import { keepAnswerTime } from "@/lib/quiz/answer-times";
import { emptyWorkspace, loadWorkspaces, saveWorkspaces } from "@/lib/quiz/workspace";
import { ExamModule } from "./ExamModule";
import { SubmitRefused } from "./send-submit";

const QID = "00000000-0000-4000-8000-000000000001";
const SIGNALS = {
  questionId: QID,
  activeMs: 41_000,
  marked: false,
  firstActionMs: 9000,
  picks: [{ choice: "B", at: 9000 }],
  crossed: [{ choice: "C", on: true, at: 12_000 }],
};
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

const show = (
  onSave: (a: { questionId: string; answer: string | null }[]) => Promise<void>,
  onSubmit = vi.fn(),
  onClockMoved = vi.fn(async () => undefined),
  onAsk = vi.fn(async () => false),
  onLeaving = vi.fn()
) =>
  render(
    <ExamModule
      sittingId={SITTING}
      module={view}
      serverNow={new Date().toISOString()}
      onSave={onSave}
      onLeaving={onLeaving}
      onSubmit={onSubmit}
      onAsk={onAsk}
      onClockMoved={onClockMoved}
    />
  );
const tick = () => act(async () => void (await vi.advanceTimersByTimeAsync(15_000)));
/** An answer is on its way a few seconds after it was given. */
const answerGoes = () => act(async () => void (await vi.advanceTimersByTimeAsync(4_000)));
const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));

beforeEach(() => {
  vi.useFakeTimers();
  nav.push.mockReset();
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the exam's autosave", () => {
  it("sends how a question was answered with its answer", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    show(onSave);
    fireEvent.click(screen.getByText("signals"));
    await tick();
    const { picks, crossed, firstActionMs: firstMs } = SIGNALS;
    expect(onSave.mock.calls[0][0]).toEqual([
      expect.objectContaining({ seconds: 41, path: { firstMs, picks, crossed } }),
    ]);
  });

  it("an answer goes within seconds, and one changed at once goes as it was left", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    show(onSave);
    fireEvent.click(screen.getByText("pick"));
    await act(async () => void (await vi.advanceTimersByTimeAsync(2_000)));
    fireEvent.click(screen.getByText("clear"));
    await act(async () => void (await vi.advanceTimersByTimeAsync(2_000)));
    expect(onSave).not.toHaveBeenCalled();
    await answerGoes();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toEqual([expect.objectContaining({ answer: null })]);
  });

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

  it("an answer crossed out is saved and submitted as no answer, however late it gets through", async () => {
    const onSave = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    show(onSave, onSubmit);
    fireEvent.click(screen.getByText("pick"));
    await tick();
    fireEvent.click(screen.getByText("clear"));
    await tick();
    await tick();
    const [picked, , cleared] = onSave.mock.calls.map((c) => c[0][0]);
    expect(cleared).toMatchObject({ questionId: QID, answer: null });
    // the later of the two, so the server lets go of the first
    expect(Date.parse(cleared.answeredAt)).toBeGreaterThan(Date.parse(picked.answeredAt));
    fireEvent.click(screen.getByText("submit"));
    await flush();
    expect(onSubmit.mock.calls[0][0]).toEqual([expect.objectContaining({ answer: null })]);
  });

  it("a save still on its way is never overtaken: Exit waits for it, then sends the rest", async () => {
    let done = () => undefined as void;
    const onSave = vi
      .fn()
      .mockImplementationOnce(() => new Promise<void>((r) => (done = r)))
      .mockResolvedValue(undefined);
    show(onSave);
    fireEvent.click(screen.getByText("pick"));
    await answerGoes();
    fireEvent.click(screen.getByText("pick"));
    fireEvent.click(screen.getByText("exit"));
    await flush();
    expect(onSave).toHaveBeenCalledTimes(1);
    done();
    await flush();
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(nav.push).toHaveBeenCalledWith("/learn/tests");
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

  it("a save that never answers frees the next tick", async () => {
    const onSave = vi
      .fn()
      .mockImplementationOnce(() => new Promise<void>(() => undefined))
      .mockResolvedValue(undefined);
    show(onSave);
    fireEvent.click(screen.getByText("pick"));
    await tick();
    expect(onSave).toHaveBeenCalledTimes(1);
    // eight seconds without an answer count as a failure; the next tick sends the answers again
    await tick();
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it("Exit leaves within a few seconds on a stalled connection", async () => {
    const onSave = vi.fn(() => new Promise<void>(() => undefined));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    show(onSave);
    fireEvent.click(screen.getByText("pick"));
    fireEvent.click(screen.getByText("exit"));
    await act(async () => void (await vi.advanceTimersByTimeAsync(2_900)));
    expect(nav.push).not.toHaveBeenCalled();
    // busy while it waits, so a second press does nothing
    expect((screen.getByText("exit") as HTMLButtonElement).disabled).toBe(true);
    await act(async () => void (await vi.advanceTimersByTimeAsync(200)));
    expect(nav.push).toHaveBeenCalledWith("/learn/tests");
    quiet.mockRestore();
  });

  it("Submit waits for a save still on its way", async () => {
    let done = () => undefined as void;
    const order: string[] = [];
    const onSave = vi.fn(
      () =>
        new Promise<void>((r) => {
          done = () => {
            order.push("save");
            r();
          };
        })
    );
    const onSubmit = vi.fn(async () => void order.push("submit"));
    show(onSave, onSubmit);
    fireEvent.click(screen.getByText("pick"));
    await answerGoes();
    fireEvent.click(screen.getByText("submit"));
    await flush();
    expect(onSubmit).not.toHaveBeenCalled();
    done();
    await flush();
    expect(order).toEqual(["save", "submit"]);
  });

  it("a submit that failed and read the module again keeps the answers this device has not saved", async () => {
    // saves fail, so the pick exists only on this device; the server still holds A
    const onSave = vi.fn(async () => {
      throw new Error("offline");
    });
    const onSubmit = vi.fn(async () => undefined);
    const props = {
      sittingId: SITTING,
      serverNow: new Date().toISOString(),
      onSave,
      onLeaving: vi.fn(),
      onSubmit,
      onAsk: async () => false,
      onClockMoved: async () => undefined,
    };
    const savedA = () => ({
      [QID]: { answer: "A", seconds: 5, changes: 1, flagged: false },
    });
    const older = {
      ...(view as object),
      saved: { [QID]: { answer: "A", seconds: 5, changes: 1, flagged: false } },
    } as never;
    const shown = render(<ExamModule {...props} module={older} />);
    fireEvent.click(screen.getByText("pick"));
    await tick();
    // the submit failed; the flow read the exam again and handed over a new copy of the same module
    shown.rerender(
      <ExamModule {...props} module={{ ...(older as object), saved: savedA() } as never} />
    );
    fireEvent.click(screen.getByText("submit"));
    await flush();
    const sent = (
      onSubmit.mock.calls[0] as unknown as [{ questionId: string; answer: string }[]]
    )[0];
    expect(sent.find((a) => a.questionId === QID)?.answer).toBe("B");
  });
});

describe("a reload when another device was used (reliability A9)", () => {
  const KEY = `${SITTING}:rw1`;
  const NOW = Date.parse("2026-12-12T15:10:00Z");
  const reload = (tabAt: string | null, savedAt: string) => {
    vi.setSystemTime(NOW);
    // what the tab kept: A, with a choice crossed out
    saveWorkspaces(KEY, { [QID]: { ...emptyWorkspace(), answer: "A", crossedOut: ["D"] } });
    if (tabAt) keepAnswerTime(KEY, QID, tabAt, "A");
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <ExamModule
        sittingId={SITTING}
        serverNow={new Date(NOW).toISOString()}
        module={
          {
            ...(view as object),
            saved: {
              [QID]: { answer: "B", seconds: 5, changes: 2, flagged: false, answeredAt: savedAt },
            },
          } as never
        }
        onSave={onSave}
        onLeaving={vi.fn()}
        onSubmit={vi.fn()}
        onAsk={async () => false}
        onClockMoved={vi.fn()}
      />
    );
    return onSave;
  };

  it("shows and keeps the server's newer answer, not the tab's older one", async () => {
    const onSave = reload("2026-12-12T15:01:00.000Z", "2026-12-12T15:05:00+00:00");
    // what the quiz screen reads as it opens
    expect(loadWorkspaces(KEY)[QID]).toMatchObject({ answer: "B", crossedOut: ["D"] });
    await tick();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("keeps the tab's answer when it was given after the last save, and saves it", async () => {
    const onSave = reload("2026-12-12T15:09:55.000Z", "2026-12-12T15:05:00+00:00");
    expect(loadWorkspaces(KEY)[QID].answer).toBe("A");
    await tick();
    expect(onSave.mock.calls[0][0]).toEqual([
      expect.objectContaining({ answer: "A", answeredAt: "2026-12-12T15:09:55.000Z", changes: 3 }),
    ]);
  });

  it("sends the moment an answer was given, on the server's clock", async () => {
    vi.setSystemTime(NOW);
    const onSave = vi.fn().mockResolvedValue(undefined);
    // this device runs two minutes behind the server
    render(
      <ExamModule
        sittingId={SITTING}
        serverNow={new Date(NOW + 120_000).toISOString()}
        module={view}
        onSave={onSave}
        onLeaving={vi.fn()}
        onSubmit={vi.fn()}
        onAsk={async () => false}
        onClockMoved={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText("pick"));
    await tick();
    expect(onSave.mock.calls[0][0]).toEqual([
      expect.objectContaining({ answer: "B", answeredAt: "2026-12-12T15:12:00.000Z" }),
    ]);
  });
});

describe("a submit that does not get through", () => {
  const KEY = `${SITTING}:rw1`;
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const kept = () => {
    saveWorkspaces(KEY, { [QID]: { ...emptyWorkspace(), answer: "B" } });
  };

  it("at the end of the time it is sent again until it arrives, with the same answers", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);
    show(vi.fn().mockResolvedValue(undefined), onSubmit);
    fireEvent.click(screen.getByText("pick"));
    kept();
    fireEvent.click(screen.getByText("time runs out"));
    await flush();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    // the answers stay with this tab, and the module stays covered: nothing can be changed now
    expect(loadWorkspaces(KEY)[QID]?.answer).toBe("B");
    expect(screen.getByRole("status").textContent).toBe("Saving your answers…");
    await wait(5_000);
    await wait(5_000);
    expect(onSubmit).toHaveBeenCalledTimes(3);
    expect(onSubmit.mock.calls[2][0]).toEqual([
      expect.objectContaining({ questionId: QID, answer: "B" }),
    ]);
    expect(screen.queryByRole("status")).toBeNull();
    await wait(30_000);
    expect(onSubmit).toHaveBeenCalledTimes(3);
  });

  it("the time running out during a submit that then fails sends it again too", async () => {
    let fail!: (e: Error) => void;
    const onSubmit = vi
      .fn()
      .mockImplementationOnce(() => new Promise((_, no) => (fail = no)))
      .mockResolvedValue(undefined);
    show(vi.fn().mockResolvedValue(undefined), onSubmit);
    fireEvent.click(screen.getByText("submit"));
    await flush();
    fireEvent.click(screen.getByText("time runs out"));
    await act(async () => fail(new Error("offline")));
    await wait(5_000);
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it("before the time is up it gives the screen back, with the answers still kept", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("offline"));
    show(vi.fn().mockResolvedValue(undefined), onSubmit);
    kept();
    fireEvent.click(screen.getByText("submit"));
    await wait(20_000);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).toBeNull();
    expect(loadWorkspaces(KEY)[QID]?.answer).toBe("B");
  });

  it("one that never answers gives the screen back, says so, and can be sent again", async () => {
    const signals: AbortSignal[] = [];
    const onSubmit = vi
      .fn()
      .mockImplementationOnce((_a, _t, signal: AbortSignal) => {
        signals.push(signal);
        return new Promise(() => undefined);
      })
      .mockResolvedValue(undefined);
    show(vi.fn().mockResolvedValue(undefined), onSubmit);
    fireEvent.click(screen.getByText("pick"));
    fireEvent.click(screen.getByText("submit"));
    await wait(24_000);
    expect(screen.getByRole("status").textContent).toBe("Saving your answers…");
    expect(signals[0].aborted).toBe(false);
    await wait(1_000);
    expect(signals[0].aborted).toBe(true);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("We could not reach Karman.");
    fireEvent.click(screen.getByText("submit"));
    await flush();
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit.mock.calls[1][0]).toEqual([expect.objectContaining({ answer: "B" })]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("one whose answer was lost, but which is in, never says it failed", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const onAsk = vi.fn(async () => true);
    show(vi.fn().mockResolvedValue(undefined), onSubmit, undefined, onAsk);
    kept();
    fireEvent.click(screen.getByText("submit"));
    await wait(20_000);
    expect(onAsk).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
    // it is in, so nothing of it is kept here
    expect(loadWorkspaces(KEY)[QID]).toBeUndefined();
  });

  it("says it failed when nobody answers the question either", async () => {
    const onAsk = vi.fn(() => new Promise<boolean>(() => undefined));
    show(vi.fn(), vi.fn().mockRejectedValue(new Error("offline")), undefined, onAsk);
    fireEvent.click(screen.getByText("submit"));
    await wait(7_000);
    expect(screen.getByRole("status").textContent).toBe("Saving your answers…");
    await wait(1_000);
    expect(screen.getByRole("alert").textContent).toContain("We could not reach Karman.");
  });

  it("one the server answered but did not take says the server's own words, not the connection's", async () => {
    const said = "That did not go through. Your saved answers are safe. Try again.";
    show(vi.fn(), vi.fn().mockRejectedValue(new SubmitRefused(said)));
    fireEvent.click(screen.getByText("submit"));
    await flush();
    expect(screen.getByRole("alert").textContent).toBe(said);
  });

  it("one that never answers once the time is up is sent again by itself", async () => {
    const onSubmit = vi
      .fn()
      .mockImplementationOnce(() => new Promise(() => undefined))
      .mockResolvedValue(undefined);
    show(vi.fn().mockResolvedValue(undefined), onSubmit);
    fireEvent.click(screen.getByText("time runs out"));
    await wait(30_000);
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("stops once the module has left the screen", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("offline"));
    const shown = show(vi.fn(), onSubmit);
    fireEvent.click(screen.getByText("time runs out"));
    await flush();
    shown.unmount();
    await wait(30_000);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("the device's clock set during a module", () => {
  const seconds = (n: number) =>
    act(async () => void (await vi.advanceTimersByTimeAsync(n * 1000)));

  it("asks the server for its clock again, once for each time it is set", async () => {
    const onClockMoved = vi.fn(async () => undefined);
    show(vi.fn().mockResolvedValue(undefined), vi.fn(), onClockMoved);
    await seconds(60);
    expect(onClockMoved).not.toHaveBeenCalled();
    vi.setSystemTime(Date.now() - 1_800_000);
    await seconds(1);
    expect(onClockMoved).toHaveBeenCalledTimes(1);
  });

  it("set back, an answer changed after it still counts as the later one", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const start = Date.now();
    vi.setSystemTime(start);
    const saved = new Date(start - 1000).toISOString();
    render(
      <ExamModule
        sittingId={SITTING}
        module={
          {
            ...(view as object),
            saved: {
              [QID]: { answer: "A", seconds: 5, changes: 1, flagged: false, answeredAt: saved },
            },
          } as never
        }
        serverNow={new Date(start).toISOString()}
        onSave={onSave}
        onLeaving={vi.fn()}
        onSubmit={vi.fn()}
        onAsk={async () => false}
        onClockMoved={vi.fn(async () => undefined)}
      />
    );
    vi.setSystemTime(start - 1_800_000);
    fireEvent.click(screen.getByText("pick"));
    await tick();
    const at = onSave.mock.calls[0][0][0].answeredAt as string;
    expect(Date.parse(at)).toBeGreaterThan(Date.parse(saved));
  });

  it("0:00 while the server still has time gives the module back, its answers kept", async () => {
    const onSubmit = vi.fn().mockResolvedValue("open");
    show(vi.fn().mockResolvedValue(undefined), onSubmit);
    saveWorkspaces(`${SITTING}:rw1`, { [QID]: { ...emptyWorkspace(), answer: "B" } });
    fireEvent.click(screen.getByText("time runs out"));
    await seconds(20);
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      true,
      expect.any(AbortSignal)
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(loadWorkspaces(`${SITTING}:rw1`)[QID]?.answer).toBe("B");
    // Submit pressed by the student says so
    fireEvent.click(screen.getByText("submit"));
    await flush();
    expect(onSubmit).toHaveBeenLastCalledWith(expect.anything(), false, expect.any(AbortSignal));
  });
});

describe("a bookmark and a reload", () => {
  const marks = () => screen.getByTestId("marks").textContent;
  const open = (onSave = vi.fn().mockResolvedValue(undefined), flagged = false) => {
    cleanup();
    const saved = { [QID]: { answer: null, flagged, seconds: 0, changes: 0, answeredAt: null } };
    render(
      <ExamModule
        sittingId={SITTING}
        module={{ ...(view as object), saved } as never}
        serverNow={new Date().toISOString()}
        onSave={onSave}
        onLeaving={vi.fn()}
        onSubmit={vi.fn()}
        onAsk={async () => false}
        onClockMoved={vi.fn(async () => undefined)}
      />
    );
    return onSave;
  };

  it("set, and reloaded before the exam's save: still there, and then saved", async () => {
    open();
    fireEvent.click(screen.getByText("mark"));
    await flush();
    const onSave = open();
    await flush();
    expect(marks()).toBe("1");
    await tick();
    expect(onSave.mock.calls[0][0]).toEqual([expect.objectContaining({ flagged: true })]);
    // saved: another device may take it off now, and this tab does not put it back
    open();
    await flush();
    expect(marks()).toBe("0");
  });

  it("taken off, and reloaded before the save: stays off", async () => {
    open(undefined, true);
    await flush();
    expect(marks()).toBe("1");
    fireEvent.click(screen.getByText("unmark"));
    await flush();
    open(undefined, true);
    await flush();
    expect(marks()).toBe("0");
  });

  it("one the Library refused is not kept", async () => {
    setBookmark.mockRejectedValueOnce(new Error("offline"));
    open();
    fireEvent.click(screen.getByText("mark"));
    await flush();
    open();
    await flush();
    expect(marks()).toBe("0");
  });
});

describe("the page goes away before the timer has saved", () => {
  const leaving = () => {
    const onLeaving = vi.fn();
    const shown = show(
      vi.fn().mockResolvedValue(undefined),
      undefined,
      undefined,
      undefined,
      onLeaving
    );
    return { onLeaving, shown };
  };
  const sentB = [expect.objectContaining({ questionId: QID, answer: "B" })];

  it("closed or put in the background: the answers go at once", () => {
    const { onLeaving } = leaving();
    window.dispatchEvent(new Event("pagehide"));
    expect(onLeaving).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("pick"));
    window.dispatchEvent(new Event("pagehide"));
    expect(onLeaving).toHaveBeenLastCalledWith(sentB);
  });

  it("left by Back: the same, and nothing once all is saved", async () => {
    const first = leaving();
    fireEvent.click(screen.getByText("pick"));
    first.shown.unmount();
    expect(first.onLeaving).toHaveBeenCalledExactlyOnceWith(sentB);
    const second = leaving();
    fireEvent.click(screen.getByText("pick"));
    await tick();
    second.shown.unmount();
    expect(second.onLeaving).not.toHaveBeenCalled();
  });

  it("closed or left while a save is on its way: the answers go again, since that save may go with it", async () => {
    const onLeaving = vi.fn();
    const shown = show(
      vi.fn(() => new Promise<void>(() => {})),
      undefined,
      undefined,
      undefined,
      onLeaving
    );
    fireEvent.click(screen.getByText("pick"));
    await tick();
    window.dispatchEvent(new Event("pagehide"));
    expect(onLeaving).toHaveBeenLastCalledWith(sentB);
    shown.unmount();
    expect(onLeaving).toHaveBeenCalledTimes(2);
  });

  it("a module that is in sends nothing more", async () => {
    const onLeaving = vi.fn();
    const shown = show(vi.fn(), undefined, undefined, undefined, onLeaving);
    fireEvent.click(screen.getByText("pick"));
    fireEvent.click(screen.getByText("submit"));
    await flush();
    window.dispatchEvent(new Event("pagehide"));
    shown.unmount();
    expect(onLeaving).not.toHaveBeenCalled();
  });
});
