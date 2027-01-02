// @vitest-environment jsdom
// The break's end on Wi-Fi that is connected but dead: the request never answers, and Math is asked for again.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { SittingView } from "@/lib/exams/service";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/app/learn/exam-actions", () => ({ actionExamSave: vi.fn(), actionExamStart: vi.fn() }));
vi.mock("@/app/dashboard/student/_portal/play/intro/Intro", () => ({ Intro: () => null }));
vi.mock("@/app/dashboard/student/_portal/play/usePlay", () => ({
  usePlay: () => ({ layer: null, play: vi.fn() }),
}));
vi.mock("@/app/dashboard/student/_portal/play/ResumeIfKept", () => ({ ResumeIfKept: () => null }));
vi.mock("@/components/portal/karman/Karman", () => ({ Karman: () => null }));
vi.mock("@/components/quiz-flows/FlowStage", () => ({
  FlowStage: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
  Go: (p: { children: React.ReactNode; onClick(): void; busy?: boolean }) => (
    <button type="button" disabled={p.busy} onClick={p.onClick}>
      {p.children}
    </button>
  ),
}));
vi.mock("./ExamEnding", () => ({ ExamEnding: () => null }));
vi.mock("./ExamStart", () => ({ ExamStart: () => null }));
const opened = vi.hoisted(() => vi.fn());
vi.mock("./ExamModule", async () => {
  const { useEffect } = await import("react");
  return {
    ExamModule: (p: { module: { key: string; deadline: string } }) => {
      useEffect(() => opened(p.module.key), [p.module.key]);
      return (
        <div data-quiz-shell="">
          <b data-question-number="">1</b>
          <p>{`${p.module.key} until ${p.module.deadline}`}</p>
        </div>
      );
    },
  };
});

import { ExamFlow } from "./ExamFlow";
import { READ_GIVES_UP_MS } from "./send-submit";

const NOW = Date.parse("2026-12-12T16:10:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
let n = 0;
const pause = (ms: number) =>
  ({
    stage: "break",
    sittingId: `s-${++n}`,
    form: 3,
    serverNow: iso(NOW),
    endsAt: iso(NOW + ms),
  }) as unknown as SittingView;
const math = (deadline: string) =>
  ({
    stage: "module",
    sittingId: `s-${n}`,
    form: 3,
    serverNow: iso(Date.now()),
    module: { key: "m1", deadline },
  }) as unknown as SittingView;

/** Each request, answered by hand; one let go never answers, as in a browser. */
let asked: { body: unknown; answer(view: SittingView): void }[];
const show = (initial: SittingView) =>
  render(<ExamFlow form={3} start={null} initial={initial} student={{} as never} />);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  opened.mockClear();
  asked = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_: string, init: RequestInit) =>
        new Promise<Response>((done, fail) => {
          init.signal?.addEventListener("abort", () => fail(new DOMException("", "AbortError")));
          asked.push({
            body: JSON.parse(String(init.body)),
            answer: (value) => done(new Response(JSON.stringify({ ok: true, value }))),
          });
        })
    )
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("asks again after a request that never answers, and a late answer opens nothing twice", async () => {
  show(pause(1_000));
  await wait(1_250);
  expect(asked.map((a) => a.body)).toEqual([{ form: 3, read: true }]);
  // one at a time: nothing more until it is let go
  await wait(READ_GIVES_UP_MS - 1_000);
  expect(asked).toHaveLength(1);
  await wait(1_500);
  await wait(250);
  expect(asked).toHaveLength(2);
  await act(async () => asked[1].answer(math("second")));
  await act(async () => asked[0].answer(math("first")));
  expect(screen.getByText("m1 until second")).toBeTruthy();
  expect(opened).toHaveBeenCalledOnce();
  await wait(60_000);
  expect(asked).toHaveLength(2);
});

it("Resume gives the button back when it is never answered", async () => {
  show(pause(600_000));
  const button = () => screen.getByRole<HTMLButtonElement>("button");
  fireEvent.click(button());
  await wait(0);
  expect(asked.map((a) => a.body)).toEqual([{ sittingId: `s-${n}`, endBreak: true }]);
  expect(button().disabled).toBe(true);
  await wait(READ_GIVES_UP_MS);
  expect(button().disabled).toBe(false);
  expect(screen.getByText(/The connection dropped/)).toBeTruthy();
});

it("the clock read during the break never takes the student back from Math", async () => {
  show(pause(600_000));
  // the device's clock is set, so the server's is read
  vi.setSystemTime(Date.now() + 60_000);
  await wait(1_000);
  expect(asked).toHaveLength(1);
  fireEvent.click(screen.getByRole("button"));
  await act(async () => asked[1].answer(math("now")));
  await act(async () => asked[0].answer({ ...pause(600_000), sittingId: `s-${n}` } as SittingView));
  expect(screen.getByText("m1 until now")).toBeTruthy();
});

it("Math started on another device opens here too, though nobody touches this one", async () => {
  show(pause(600_000));
  await wait(30_000);
  expect(asked.map((a) => a.body)).toEqual([{ form: 3, read: true }]);
  await act(async () => asked[0].answer(math("now")));
  expect(screen.getByText("m1 until now")).toBeTruthy();
});

it("the keyboard goes along from the break to the first question of Math", async () => {
  // from the break to Math: the button pressed goes with its page
  show(pause(600_000));
  screen.getByRole("button").focus();
  fireEvent.click(screen.getByRole("button"));
  await act(async () => asked[0].answer(math("now")));
  expect((document.activeElement as HTMLElement).dataset.questionNumber).toBe("");
});
