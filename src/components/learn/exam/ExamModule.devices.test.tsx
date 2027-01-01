// @vitest-environment jsdom
// The same exam module open on two devices: what the other one answered is taken over. The quiz screen is a stub.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/app/learn/saved-question-actions", () => ({ actionSetBookmark: vi.fn() }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: {
    answers?: Record<string, string | null>;
    onCheck?(): void;
    onSelectAnswer(id: string, a: string | null): void;
  }) => (
    <div>
      <p data-testid="answers">{JSON.stringify(p.answers ?? {})}</p>
      <button type="button" onClick={() => p.onCheck?.()}>
        check
      </button>
      <button type="button" onClick={() => p.onSelectAnswer(QID, "B")}>
        pick
      </button>
    </div>
  ),
}));

import { ExamModule } from "./ExamModule";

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
};
const flush = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the same module answered on another device", () => {
  const given = (answer: string, ms: number) => ({
    answer,
    seconds: 5,
    changes: 1,
    flagged: false,
    answeredAt: new Date(Date.now() + ms).toISOString(),
  });
  const at = (saved: object, onLook = async () => true, onSave = vi.fn(async () => undefined)) => (
    <ExamModule
      sittingId={SITTING}
      module={{ ...view, saved } as never}
      serverNow={new Date().toISOString()}
      onSave={onSave}
      onLeaving={vi.fn()}
      onSubmit={vi.fn()}
      onAsk={async () => false}
      onClockMoved={async () => undefined}
      onLook={onLook}
    />
  );
  const answers = () => JSON.parse(screen.getByTestId("answers").textContent!);

  it("the later answer is taken, the earlier one is not", async () => {
    const { rerender } = render(at({}));
    fireEvent.click(screen.getByText("pick"));
    rerender(at({ [QID]: given("C", -60_000) }));
    expect(answers()[QID]).toBe("B");
    rerender(at({ [QID]: given("D", 60_000) }));
    expect(answers()[QID]).toBe("D");
  });

  it("asks as Check your work opens and as the student comes back, not again at once", async () => {
    const onLook = vi.fn(async () => true);
    render(at({}, onLook));
    fireEvent.click(screen.getByText("check"));
    fireEvent.focus(window);
    await flush();
    expect(onLook).toHaveBeenCalledTimes(1);
    await flush(4_000);
    fireEvent.focus(window);
    await flush();
    expect(onLook).toHaveBeenCalledTimes(2);
  });

  it("an answer changed before any save arrived goes along with the one it replaced", async () => {
    const onSave = vi.fn(async (_: object) => Promise.reject(new Error("offline")));
    const { rerender } = render(at({}, async () => true, onSave as never));
    fireEvent.click(screen.getByText("pick"));
    await flush(1_000);
    // answered again, as another device's later answer and then this one's own
    rerender(at({ [QID]: given("D", 500) }, async () => true, onSave as never));
    fireEvent.click(screen.getByText("pick"));
    await flush(20_000);
    const sent = onSave.mock.lastCall![0] as { questionId: string; answer: string; earlier: [] }[];
    const one = sent.find((a) => a.questionId === QID)!;
    expect(one.answer).toBe("B");
    expect(one.earlier).toEqual([expect.objectContaining({ answer: "D" })]);
  });

  it("handed in over there: a save goes, whose refusal tells the student", async () => {
    const onSave = vi.fn(async () => undefined);
    render(at({}, async () => false, onSave));
    fireEvent.click(screen.getByText("check"));
    await flush();
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
