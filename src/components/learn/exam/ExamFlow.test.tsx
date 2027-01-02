// @vitest-environment jsdom
// The exam's page shown again by the browser's Back, which draws it as it was when it was first
// opened: the exam is read again before anything of it is used. Invented ids only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { SittingView, StartInfo } from "@/lib/exams/service";

const actions = vi.hoisted(() => ({
  actionExamSave: vi.fn(),
  actionExamStart: vi.fn(),
  actionExamState: vi.fn(),
}));
const submit = vi.hoisted(() => ({
  run: (_timeUp?: boolean, _answers?: object[]) => Promise.resolve() as Promise<unknown>,
  ask: () => Promise.resolve(false),
  save: (_answers?: object[]) => Promise.resolve(),
}));
const sendSubmit = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/app/learn/exam-actions", () => actions);
vi.mock("./send-submit", async (real) => ({
  ...(await real<typeof import("./send-submit")>()),
  sendSubmit,
  readExam: (form: number) => actions.actionExamState({ form }),
}));
const still = vi.hoisted(() => ({ on: false }));
vi.mock("@/lib/painting/motion", () => ({ prefersStill: () => still.on }));
const intro = vi.hoisted(() => ({ began: 0, landed: () => {}, gone: () => {} }));
vi.mock("@/app/dashboard/student/_portal/play/intro/Intro", async () => {
  const { useEffect } = await import("react");
  return {
    Intro: (p: { onLanded(): void; onGone(): void }) => {
      Object.assign(intro, { landed: p.onLanded, gone: p.onGone });
      useEffect(() => void intro.began++, []);
      return <i data-testid="intro" />;
    },
  };
});
vi.mock("@/app/dashboard/student/_portal/play/intro/introKit", () => ({ takeCard: vi.fn() }));
vi.mock("@/app/dashboard/student/_portal/play/usePlay", () => ({
  usePlay: () => ({ layer: null, play: vi.fn() }),
}));
vi.mock("@/components/quiz-flows/FlowStage", () => ({
  FlowStage: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
  Go: ({ children, onClick }: { children: React.ReactNode; onClick(): void }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
}));
vi.mock("./ExamBreak", () => ({
  ExamBreak: (p: { notice: string | null }) => <p>{`break, ${p.notice}`}</p>,
}));
vi.mock("./ExamEnding", () => ({ ExamEnding: () => <p>ending</p> }));
vi.mock("./ExamStart", () => ({
  ExamStart: (p: {
    onStart(): void;
    busy: boolean;
    error: string | null;
    leading: string | null;
  }) => (
    <>
      <button type="button" onClick={p.onStart} disabled={p.busy}>
        start page
      </button>
      <p data-testid="error">{p.error}</p>
      <p data-testid="leading">{p.leading}</p>
    </>
  ),
}));
vi.mock("./ExamModule", () => ({
  ExamModule: (p: {
    serverNow: string;
    module: { key: string };
    notice: string | null;
    onAsk(): Promise<boolean>;
    onSave(answers: object[]): Promise<void>;
    onSubmit(answers: object[], timeUp: boolean, signal: AbortSignal): Promise<unknown>;
  }) => {
    submit.ask = p.onAsk;
    submit.save = (answers = []) => p.onSave(answers);
    submit.run = (timeUp = false, answers = []) => p.onSubmit(answers, timeUp, signal);
    return (
      <>
        <p>{`module ${p.module.key} read at ${p.serverNow}`}</p>
        <p data-testid="notice">{p.notice}</p>
      </>
    );
  },
}));

import { ExamFlow } from "./ExamFlow";
import { SubmitRefused } from "./send-submit";

const { signal } = new AbortController();

// each test is its own exam: the pages this tab opened are remembered for as long as it is open
let n = 0;
const moduleAt = (serverNow: string, key = "rw1") =>
  ({
    stage: "module",
    sittingId: `sitting-${n}`,
    form: n,
    serverNow,
    module: { key },
  }) as unknown as SittingView;
const OPENED = "2026-12-12T15:00:00.000Z";
const LATER = "2026-12-12T15:20:00.000Z";
const show = (initial: SittingView | null, ledBack?: string) =>
  render(
    <ExamFlow
      form={n}
      start={initial ? null : ({} as StartInfo)}
      initial={initial}
      student={{} as never}
      ledBack={ledBack}
    />
  );
const settle = () => act(async () => {});

beforeEach(() => {
  n += 1;
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("Start pressed while another exam is running", () => {
  it("takes the student back to that exam", async () => {
    const error = "The placement exam is still running. Taking you back to it.";
    actions.actionExamStart.mockResolvedValue({ ok: false, error, kind: "running", form: 99 });
    show(null);
    fireEvent.click(screen.getByText("start page"));
    await settle();
    expect(replace).toHaveBeenCalledWith("/learn/exam/99?back=1");
    // calm words, not a failure, and Start cannot be pressed again on the way
    expect(screen.getByTestId("leading").textContent).toBe(error);
    expect(screen.getByTestId("error").textContent).toBe("");
    expect(screen.getByText("start page").hasAttribute("disabled")).toBe(true);
  });

  const words = "Exam 2 is still running. You are back in it.";
  const notice = () => screen.getByTestId("notice").textContent;

  it("says why where they land, long enough to read, and takes it off the address", async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/learn/exam/2?back=1");
    show(moduleAt(OPENED), words);
    expect(notice()).toBe(words);
    // a reload has a plain address, so it says nothing; left alone until the router listens (after the effects)
    expect(window.location.search).toBe("?back=1");
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(window.location.pathname + window.location.search).toBe("/learn/exam/2");
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(notice()).toBe(words);
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(notice()).toBe("");
    vi.useRealTimers();
  });

  it("says it on the break too, and never again when Back shows the page once more", async () => {
    const pause = { ...moduleAt(OPENED), stage: "break" } as unknown as SittingView;
    show(pause, words).unmount();
    actions.actionExamState.mockResolvedValue({ ok: true, value: pause });
    show(pause, words);
    await settle();
    expect(screen.getByText("break, null")).toBeTruthy();
    cleanup();
    n += 100;
    show({ ...pause, sittingId: `sitting-${n}` } as SittingView, words);
    expect(screen.getByText(`break, ${words}`)).toBeTruthy();
  });

  it("is gone once the module it was said in is over", async () => {
    show(moduleAt(OPENED), words);
    sendSubmit.mockResolvedValue({ ok: true, value: moduleAt(LATER, "rw2") });
    await act(async () => void (await submit.run()));
    expect(notice()).toBe("");
  });
});

describe("an exam page shown again by Back", () => {
  it("opens at once the first time, with nothing read again", async () => {
    show(moduleAt(OPENED));
    expect(screen.getByText(`module rw1 read at ${OPENED}`)).toBeTruthy();
    await settle();
    expect(actions.actionExamState).not.toHaveBeenCalled();
  });

  it("never shows the old clock: the module appears once read again, with the time that is left", async () => {
    show(moduleAt(OPENED)).unmount();
    let answer!: (r: unknown) => void;
    actions.actionExamState.mockReturnValue(new Promise((r) => (answer = r)));
    show(moduleAt(OPENED));
    expect(screen.queryByText(/^module/)).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("One moment.");
    await act(async () => answer({ ok: true, value: moduleAt(LATER) }));
    expect(screen.getByText(`module rw1 read at ${LATER}`)).toBeTruthy();
  });

  it("a module that has closed since is not opened again", async () => {
    show(moduleAt(OPENED)).unmount();
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(LATER, "rw2") });
    show(moduleAt(OPENED));
    await settle();
    expect(screen.queryByText(/^module rw1/)).toBeNull();
    expect(screen.getByText(`module rw2 read at ${LATER}`)).toBeTruthy();
  });

  it("with no connection the old module stays away, and Try again reads it", async () => {
    show(moduleAt(OPENED)).unmount();
    actions.actionExamState.mockRejectedValueOnce(new Error("offline"));
    show(moduleAt(OPENED));
    await settle();
    expect(screen.getByRole("alert").textContent).toContain("The connection dropped.");
    expect(screen.queryByText(/^module/)).toBeNull();
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(LATER) });
    fireEvent.click(screen.getByText("Try again"));
    await settle();
    expect(screen.getByText(`module rw1 read at ${LATER}`)).toBeTruthy();
  });

  it("the start page of an exam that is running goes to the exam", async () => {
    show(null).unmount();
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(LATER) });
    show(null);
    await settle();
    expect(screen.getByText(`module rw1 read at ${LATER}`)).toBeTruthy();
  });
});

describe("a module's submit the server did not take", () => {
  const refused = { ok: false, error: "That did not go through." };

  it("tells the module so, while it is still open, and shows the clock as it is now", async () => {
    show(moduleAt(OPENED));
    sendSubmit.mockResolvedValue(refused);
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(LATER) });
    await act(async () => expect(submit.run()).rejects.toEqual(new SubmitRefused(refused.error)));
    expect(screen.getByText(`module rw1 read at ${LATER}`)).toBeTruthy();
  });

  it("tells the module so when the exam could not be read either", async () => {
    show(moduleAt(OPENED));
    sendSubmit.mockResolvedValue(refused);
    actions.actionExamState.mockResolvedValue(refused);
    await act(async () => expect(submit.run()).rejects.toEqual(new SubmitRefused(refused.error)));
  });

  it("tells it the server's words when the connection drops right after them", async () => {
    show(moduleAt(OPENED));
    sendSubmit.mockResolvedValue(refused);
    actions.actionExamState.mockRejectedValue(new Error("offline"));
    await act(async () => expect(submit.run()).rejects.toEqual(new SubmitRefused(refused.error)));
  });

  it("moves on when the server had closed the module", async () => {
    show(moduleAt(OPENED));
    sendSubmit.mockResolvedValue(refused);
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(LATER, "rw2") });
    await act(async () => expect(submit.run()).resolves.toBeUndefined());
    expect(screen.getByText(`module rw2 read at ${LATER}`)).toBeTruthy();
  });
});

describe("a module whose submit was never answered", () => {
  it("moves on to the result when the server has it", async () => {
    show(moduleAt(OPENED, "m2"));
    const done = { ...moduleAt(LATER), stage: "done" };
    actions.actionExamState.mockResolvedValue({ ok: true, value: done });
    await act(async () => expect(await submit.ask()).toBe(true));
    expect(screen.getByText("ending")).toBeTruthy();
  });

  it("stays when it is still open, or cannot be asked", async () => {
    show(moduleAt(OPENED, "m2"));
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(LATER, "m2") });
    await act(async () => expect(await submit.ask()).toBe(false));
    actions.actionExamState.mockRejectedValue(new Error("offline"));
    await act(async () => expect(await submit.ask()).toBe(false));
    expect(screen.getByText(/^module m2/)).toBeTruthy();
  });
});

describe("0:00 on a device whose clock was set", () => {
  it("the module the server keeps open goes on, with the server's time", async () => {
    show(moduleAt(OPENED));
    sendSubmit.mockResolvedValue({ ok: true, value: moduleAt(LATER) });
    await act(async () => expect(await submit.run(true)).toBe("open"));
    expect(sendSubmit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ timeUp: true }),
      signal
    );
    expect(screen.getByText(`module rw1 read at ${LATER}`)).toBeTruthy();
  });
});

it("the transition to the result plays once: it goes on over the result, and is gone when it says so", async () => {
  show(moduleAt(OPENED, "m2"));
  const card = document.body.appendChild(document.createElement("div"));
  card.dataset.quizShell = "";
  sendSubmit.mockResolvedValue({ ok: true, value: { ...moduleAt(LATER), stage: "done" } });
  await act(async () => void (await submit.run()));
  card.remove();
  expect(screen.getByText(/^module m2/)).toBeTruthy();
  act(() => intro.landed());
  expect(screen.getByText("ending")).toBeTruthy();
  expect(screen.getByTestId("intro")).toBeTruthy();
  expect(intro.began).toBe(1);
  act(() => intro.gone());
  expect(screen.queryByTestId("intro")).toBeNull();
});

it("goes straight to the result where less motion is asked for", async () => {
  still.on = true;
  show(moduleAt(OPENED, "m2"));
  const card = document.body.appendChild(document.createElement("div"));
  card.dataset.quizShell = "";
  sendSubmit.mockResolvedValue({ ok: true, value: { ...moduleAt(LATER), stage: "done" } });
  await act(async () => void (await submit.run()));
  card.remove();
  still.on = false;
  expect(screen.getByText("ending")).toBeTruthy();
  expect(screen.queryByTestId("intro")).toBeNull();
});

describe("a module handed in on another device while it is open here", () => {
  const late = { ok: false, error: "Time is up for this part.", kind: "late" };
  const open = (deadline: string) =>
    ({
      ...moduleAt(OPENED),
      module: { key: "rw1", title: "Section 1, Module 1", deadline, saved: {} },
    }) as SittingView;

  it("says so, and the next module waits for a press", async () => {
    show(open("2026-12-12T15:32:00.000Z"));
    actions.actionExamSave.mockResolvedValue(late);
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(LATER, "rw2") });
    await act(() => submit.save());
    expect(screen.getByRole("alert").textContent).toBe(
      "You submitted Section 1, Module 1 on another page or device. The clock of the next module is running."
    );
    expect(screen.queryByText(/module rw2/)).toBeNull();
    // minutes later: the clock is the server's of this moment, and not of when the words came
    const PRESSED = "2026-12-12T15:29:00.000Z";
    actions.actionExamState.mockResolvedValue({ ok: false, error: "No connection." });
    fireEvent.click(screen.getByText("Continue"));
    await settle();
    expect(screen.getByText("No connection.")).toBeTruthy();
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(PRESSED, "rw2") });
    fireEvent.click(screen.getByText("Continue"));
    await settle();
    expect(screen.getByText(`module rw2 read at ${PRESSED}`)).toBeTruthy();
  });

  // a slow line: this page's own last save arrives after its own hand-in, and is refused (blind test, 2027-01-01)
  it("says it too when Submit is pressed with answers that came after that", async () => {
    show(open("2026-12-12T15:32:00.000Z"));
    const next = (ended: string) => ({
      ok: true,
      value: { ...moduleAt("2026-12-12T15:21:00.000Z", "rw2"), ended: { rw1: ended } },
    });
    const given = [
      { questionId: "a", answer: "B", answeredAt: "2026-12-12T15:10:00.000Z" },
      { questionId: "b", answer: "C", answeredAt: "2026-12-12T15:16:00.000Z" },
      { questionId: "c", answer: "D", answeredAt: "2026-12-12T15:17:00.000Z" },
    ];
    sendSubmit.mockResolvedValue(next("2026-12-12T15:15:00.000Z"));
    await act(async () => void (await submit.run(false, given)));
    expect(screen.getByRole("alert").textContent).toBe(
      "You submitted Section 1, Module 1 on another page or device. 2 answers on this device came after that and do not count. The clock of the next module is running."
    );
    cleanup();
    // its own hand-in, and one the clock made: nothing to say
    for (const timeUp of [false, true]) {
      show(open("2026-12-12T15:32:00.000Z"));
      sendSubmit.mockResolvedValue(next(timeUp ? "2026-12-12T15:16:30.000Z" : LATER));
      await act(async () => void (await submit.run(timeUp, given)));
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.getByText(/^module rw2/)).toBeTruthy();
      cleanup();
    }
  });

  // one device on a bad line: Submit arrived, its reply did not, and the student answered on
  it("names no other device when this page's own Submit got no reply", async () => {
    const said =
      "Section 1, Module 1 was already submitted. 1 answer on this device came after that and does not count. The clock of the next module is running.";
    const next = {
      ...moduleAt("2026-12-12T15:21:00.000Z", "rw2"),
      ended: { rw1: "2026-12-12T15:15:00.000Z" },
    };
    const before = { questionId: "a", answer: "B", answeredAt: "2026-12-12T15:10:00.000Z" };
    const after = { questionId: "b", answer: "C", answeredAt: "2026-12-12T15:16:00.000Z" };
    const unheard = async () => {
      n += 1; // a page opened anew
      show(open("2026-12-12T15:32:00.000Z"));
      sendSubmit.mockRejectedValueOnce(new Error("Failed to fetch"));
      await act(async () => void (await submit.run(false, [before]).catch(() => undefined)));
      expect(screen.queryByRole("alert")).toBeNull();
      actions.actionExamState.mockResolvedValue({ ok: true, value: next });
    };
    // the next answer is refused
    await unheard();
    actions.actionExamSave.mockResolvedValue(late);
    await act(async () => void (await submit.save([before, after])));
    expect(screen.getByRole("alert").textContent).toBe(said);
    cleanup();
    // or Submit is pressed again
    await unheard();
    sendSubmit.mockResolvedValue({ ok: true, value: next });
    await act(async () => void (await submit.run(false, [before, after])));
    expect(screen.getByRole("alert").textContent).toBe(said);
    cleanup();
    // nothing answered since: nothing to say
    await unheard();
    await act(async () => void (await submit.save([before])));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(/^module rw2/)).toBeTruthy();
  });

  // handed in with nothing in it, the exam is there no more: this page went on taking answers (2027-01-01)
  describe("with nothing in it, so that the exam is gone", () => {
    const missing = { ok: false, error: "This exam is not available", kind: "missing" };
    const given = [
      { questionId: "a", answer: "B", answeredAt: LATER },
      { questionId: "b", answer: null, answeredAt: null },
    ];
    const SAID =
      "You submitted Section 1, Module 1 on another page or device. 1 answer on this device came after that and does not count.";
    beforeEach(() => {
      show(open("2026-12-12T15:32:00.000Z"));
      actions.actionExamState.mockResolvedValue({ ok: true, value: null });
    });

    it("says so at the first answer, and then opens the exams", async () => {
      actions.actionExamSave.mockResolvedValue(missing);
      await act(() => submit.save(given));
      expect(screen.getByRole("alert").textContent).toBe(SAID);
      expect(replace).not.toHaveBeenCalled();
      fireEvent.click(screen.getByText("Continue"));
      await settle();
      expect(replace).toHaveBeenCalledWith("/learn/tests");
    });

    it("says so while it is being put away", async () => {
      actions.actionExamSave.mockResolvedValue(late);
      await act(() => submit.save(given));
      expect(screen.getByRole("alert").textContent).toBe(SAID);
      expect(replace).not.toHaveBeenCalled();
    });

    it("says so when the module is submitted here", async () => {
      sendSubmit.mockResolvedValue(missing);
      await act(async () => void (await submit.run(false, given)));
      expect(screen.getByRole("alert").textContent).toBe(SAID);
      expect(replace).not.toHaveBeenCalled();
    });

    it("opens the exams when nothing was answered here either", async () => {
      sendSubmit.mockResolvedValue(missing);
      await act(async () => void (await submit.run()));
      expect(screen.queryByRole("alert")).toBeNull();
      expect(replace).toHaveBeenCalledWith("/learn/tests");
    });
  });

  it("never says so of the module this page sent in itself", async () => {
    show(open("2026-12-12T15:32:00.000Z"));
    sendSubmit.mockResolvedValue({ ok: true, value: moduleAt(LATER, "rw2") });
    let refuse = (_: unknown) => {};
    actions.actionExamSave.mockReturnValue(new Promise((r) => (refuse = r)));
    const saving = submit.save([{ questionId: "a" }]);
    await act(() => submit.run());
    actions.actionExamState.mockClear();
    await act(async () => {
      refuse(late);
      await saving;
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(`module rw2 read at ${LATER}`)).toBeTruthy();
    expect(actions.actionExamState).not.toHaveBeenCalled();
  });

  it("says how many answers of this device came too late", async () => {
    show(open("2026-12-12T15:32:00.000Z"));
    const given = (questionId: string, time: string) => ({
      questionId,
      answeredAt: `2026-12-12T${time}.000Z`,
    });
    const first = [given("a", "15:02:00")];
    actions.actionExamSave.mockResolvedValue({ ok: true, value: { saved: 1 } });
    await act(() => submit.save(first));
    actions.actionExamSave.mockResolvedValue(late);
    const next = { ...moduleAt(LATER, "rw2"), ended: { rw1: "2026-12-12T15:10:00.000Z" } };
    actions.actionExamState.mockResolvedValue({ ok: true, value: next });
    // b was given in time and counts; c and d came after the hand-in
    const all = [...first, given("b", "15:09:59"), given("c", "15:10:03"), given("d", "15:10:09")];
    await act(() => submit.save(all));
    expect(screen.getByRole("alert").textContent).toContain(
      "2 answers on this device came after that and do not count."
    );
  });

  it("one whose time ran out goes on by itself, as its clock said it would", async () => {
    show(open("2026-12-12T15:19:00.000Z"));
    actions.actionExamSave.mockResolvedValue(late);
    actions.actionExamState.mockResolvedValue({ ok: true, value: moduleAt(LATER, "rw2") });
    await act(() => submit.save());
    expect(screen.getByText(`module rw2 read at ${LATER}`)).toBeTruthy();
  });
});

// the other device's last answers were heard after the result was made: the first score stood there for good
it("reads the result again 5 and 25 seconds after the exam ended, and never for one that is only looked at", async () => {
  vi.useFakeTimers();
  still.on = true;
  const done = { ...moduleAt(LATER), stage: "done" } as unknown as SittingView;
  const page = show(moduleAt(OPENED));
  sendSubmit.mockResolvedValue({ ok: true, value: done });
  await act(async () => void (await submit.run()));
  expect(screen.getByText("ending")).toBeTruthy();
  actions.actionExamState.mockResolvedValue({ ok: true, value: done });
  await act(async () => void (await vi.advanceTimersByTimeAsync(5_000)));
  expect(actions.actionExamState).toHaveBeenCalledOnce();
  await act(async () => void (await vi.advanceTimersByTimeAsync(25_000)));
  expect(actions.actionExamState).toHaveBeenCalledTimes(2);
  page.unmount();
  n += 1;
  show({ ...done, sittingId: `sitting-${n}` } as SittingView);
  await act(async () => void (await vi.advanceTimersByTimeAsync(60_000)));
  expect(actions.actionExamState).toHaveBeenCalledTimes(2);
  still.on = false;
  vi.useRealTimers();
});
