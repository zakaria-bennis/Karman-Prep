// @vitest-environment jsdom
// The exam's page shown again by the browser's Back, which draws it as it was when it was first
// opened: the exam is read again before anything of it is used. Invented ids only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { SittingView, StartInfo } from "@/lib/exams/service";

const actions = vi.hoisted(() => ({
  actionExamEndBreak: vi.fn(),
  actionExamSave: vi.fn(),
  actionExamStart: vi.fn(),
  actionExamState: vi.fn(),
}));
const submit = vi.hoisted(() => ({
  run: (_timeUp?: boolean) => Promise.resolve() as Promise<unknown>,
}));
const sendSubmit = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/app/learn/exam-actions", () => actions);
vi.mock("./send-submit", async (real) => ({
  ...(await real<typeof import("./send-submit")>()),
  sendSubmit,
}));
vi.mock("@/app/dashboard/student/_portal/play/intro/Intro", () => ({ Intro: () => null }));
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
vi.mock("./ExamBreak", () => ({ ExamBreak: () => <p>break</p> }));
vi.mock("./ExamEnding", () => ({ ExamEnding: () => <p>ending</p> }));
vi.mock("./ExamStart", () => ({
  ExamStart: ({ onStart, error }: { onStart(): void; error: string | null }) => (
    <button type="button" onClick={onStart}>
      {error ?? "start page"}
    </button>
  ),
}));
vi.mock("./ExamModule", () => ({
  ExamModule: (p: {
    serverNow: string;
    module: { key: string };
    onSubmit(answers: object[], timeUp: boolean, signal: AbortSignal): Promise<unknown>;
  }) => {
    submit.run = (timeUp = false) => p.onSubmit([], timeUp, signal);
    return <p>{`module ${p.module.key} read at ${p.serverNow}`}</p>;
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
const show = (initial: SittingView | null) =>
  render(
    <ExamFlow
      form={n}
      start={initial ? null : ({} as StartInfo)}
      initial={initial}
      student={{} as never}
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
    expect(replace).toHaveBeenCalledWith("/learn/exam/99");
    expect(screen.getByText(error)).toBeTruthy();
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
