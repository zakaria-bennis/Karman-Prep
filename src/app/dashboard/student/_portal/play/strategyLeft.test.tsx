// @vitest-environment jsdom
// A strategy quiz left halfway opens where it was left, on this device or another, and a finished one starts anew.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { KeptLeft } from "@/lib/student/strategy-left";

type Shell = {
  questions: { id: string }[];
  index: number;
  attemptKey: string;
  reviews: Record<string, { studentAnswer: string }>;
  onSubmit(id: string, answer: string): void;
  onNavigate(i: number): void;
  onFinish(): void;
};
let shell: Shell;
const account = vi.hoisted(() => ({ left: null as unknown, online: true }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: Shell) => ((shell = p), null),
}));
vi.mock("@/lib/student/strategy-left-actions", () => ({
  actionStrategyLeft: async () => {
    if (!account.online) throw new Error("offline");
    return { ok: true, left: account.left };
  },
  actionKeepStrategy: async ({ left }: { left: unknown }) => {
    if (!account.online) throw new Error("offline");
    account.left = left;
    return { ok: true };
  },
}));
import { sectionStart } from "@/lib/quiz/workspace";
import { LocalPlay } from "./LocalPlay";
import { readLeft } from "./strategyLeft";

const made = ["one", "two", "three"].map((text) => ({
  text,
  choices: ["a", "b", "c", "d"],
  right: 1,
  why: "",
}));
let n = 0;
const open = async (questions = made) => {
  cleanup();
  const left = await readLeft("m-circles", questions);
  render(
    <LocalPlay
      questions={questions}
      section="Strategy"
      topic="Circles"
      playKey={`0000000${n++}`}
      leftAs="m-circles"
      left={left}
      onFinished={() => {}}
      onExit={() => {}}
    />
  );
  await act(async () => {});
};
const said = () => shell.questions.map((q) => shell.reviews[q.id]?.studentAnswer ?? null);
const answer = (i: number, letter: string) =>
  act(async () => shell.onSubmit(shell.questions[i].id, letter));
/** What the account and another device hold; this device's own memory is put away. */
const otherDevice = () => localStorage.clear();

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  account.left = null;
  account.online = true;
});
afterEach(cleanup);

it("goes on from the phone to the laptop, with its answers, on the question it was left on", async () => {
  await open();
  await answer(0, "B");
  await act(async () => shell.onNavigate(1));
  otherDevice();
  await open();
  expect(said()).toEqual(["B", null, null]);
  expect(shell.index).toBe(1);
});

it("finished on the laptop, it is not brought back by what the phone still holds", async () => {
  await open();
  await answer(0, "B");
  account.left = null;
  await open();
  expect(said()).toEqual([null, null, null]);
});

it("an answer given with the line gone is there, and reaches the account at the next opening", async () => {
  await open();
  await answer(0, "B");
  account.online = false;
  await answer(1, "C");
  await open();
  expect(said()).toEqual(["B", "C", null]);
  account.online = true;
  await open();
  expect(said()).toEqual(["B", "C", null]);
  expect((account.left as KeptLeft).answers).toEqual(["B", "C", null]);
});

it("starts anew once it was finished, also with the line gone, and once its questions changed", async () => {
  await open();
  await answer(0, "B");
  await open([...made.slice(0, 2), { ...made[2], text: "another" }]);
  expect(said()).toEqual([null, null, null]);
  await open();
  expect(said()).toEqual(["B", null, null]);
  account.online = false;
  await act(async () => shell.onFinish());
  account.online = true;
  await open();
  expect(said()).toEqual([null, null, null]);
  expect(account.left).toBeNull();
});

it("goes on with its clock, and a finished one starts a new one", async () => {
  await open();
  // the quiz screen keeps its start under the play's own key
  const first = sectionStart(shell.attemptKey, 1000);
  await answer(0, "B");
  await open();
  expect(sectionStart(shell.attemptKey, 90_000)).toBe(first);
  act(() => shell.onFinish());
  await open();
  expect(sectionStart(shell.attemptKey, 120_000)).toBe(120_000);
});
