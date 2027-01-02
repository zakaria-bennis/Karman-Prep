// @vitest-environment jsdom
// Bookmarks of an exam under the real quiz screen: opened again further on, the screen draws question 1 for a
// moment and leaves it, and what it says of question 1 then must not take its bookmark off. Invented ids only.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadFigureEngine } from "@/components/learn/figures/engine-loader";
import { FIXTURE } from "../../../../tests/quiz-shell/fixture/questions";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/app/learn/saved-question-actions", () => ({ actionSetBookmark: vi.fn() }));
import { keepMark, keptMarks } from "@/lib/quiz/kept-marks";
import { ExamModule } from "./ExamModule";

await loadFigureEngine();
// jsdom measures no text
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;

const SITTING = "00000000-0000-4000-8000-0000000000aa";
const KEY = `${SITTING}:rw1`;
const questions = FIXTURE.slice(0, 2).map((f) => f.q);
const [first] = questions;
const moduleWith = (flagged: boolean) =>
  ({
    key: "rw1",
    section: "reading",
    number: 1,
    title: "Reading and Writing",
    questions,
    saved: { [first.id]: { answer: null, seconds: 5, changes: 0, flagged, answeredAt: null } },
    deadline: new Date(Date.now() + 3_600_000).toISOString(),
    seconds: 1920,
  }) as never;
const onSave = vi.fn(async (_: { questionId: string; flagged: boolean }[]) => undefined);
const exam = (flagged: boolean) => (
  <ExamModule
    sittingId={SITTING}
    module={moduleWith(flagged)}
    serverNow={new Date().toISOString()}
    onSave={onSave}
    onLeaving={vi.fn()}
    onSubmit={vi.fn()}
    onAsk={vi.fn(async () => false)}
    onClockMoved={vi.fn(async () => undefined)}
    onLook={async () => true}
  />
);
const tick = () => act(async () => void (await vi.advanceTimersByTimeAsync(15_000)));
const savedFirst = () => onSave.mock.lastCall?.[0].find((a) => a.questionId === first.id)?.flagged;

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  onSave.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("a bookmark on question 1 outlives a reload on a later question", async () => {
  sessionStorage.setItem(`kp-exam-at:${KEY}`, "1");
  render(exam(true));
  await tick();
  expect(savedFirst()).toBe(true);
});

it("one taken off stays off when the exam is read again before the save", async () => {
  keepMark(KEY, first.id, false);
  const { rerender } = render(exam(true));
  // the server's copy still has it
  rerender(exam(true));
  await tick();
  expect(savedFirst()).toBe(false);
  expect(keptMarks(KEY)).toEqual({});
});
