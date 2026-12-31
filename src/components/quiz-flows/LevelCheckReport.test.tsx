// @vitest-environment jsdom
// The level check's result: who is offered the free trial, and what "Review every question" opens.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RunView } from "@/lib/assembler/run-types";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));
vi.mock("./FlowStage", () => ({
  FlowStage: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Go: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
}));
const plan = vi.hoisted(() => vi.fn((_: Record<string, unknown>) => null));
vi.mock("./LevelCheckPlan", () => ({ LevelCheckPlan: plan }));
vi.mock("@/app/dashboard/student/_portal/trial/TrialOffer", () => ({
  default: ({ open }: { open: boolean }) => (open ? <p>the trial offer</p> : null),
}));
vi.mock("@/app/dashboard/student/_portal/start/startStore", () => ({ markStartDone: vi.fn() }));
vi.mock("@/lib/portal/settings-actions", () => ({ actionSaveStudyChoice: vi.fn() }));
vi.mock("@/components/learn/exam/ExamEnding", () => ({
  useRise: (value: number) => ({ value, landed: true }),
}));
vi.mock("@/components/learn/exam/ExamReach", () => ({ ExamReach: () => null }));
vi.mock("@/components/learn/exam/Mirror", () => ({ Mirror: () => null }));
vi.mock("@/components/learn/quiz-shell/ReviewedQuestion", () => ({
  ReviewedQuestion: ({ q }: { q: { id: string } }) => <p>question {q.id}</p>,
}));

import { keepKnown } from "@/lib/onboarding/known";
import { GivenBy } from "./given-by";
import { LevelCheckReport } from "./LevelCheckReport";
import { LEVEL_CHECK_WORDS as W } from "./level-check-words";

const section = (key: string, title: string, subject: string, ids: string[]) => ({
  key,
  title,
  subject,
  right: 1,
  total: ids.length,
  topics: {},
  questions: ids.map((id) => ({ id })),
});
const sections = [
  section("rw", "Reading and Writing", "reading", ["a", "b"]),
  section("math", "Math", "math", ["c"]),
];
const run = {
  sections,
  reviews: {
    a: { isCorrect: true, studentAnswer: "A" },
    b: { isCorrect: false, studentAnswer: "B" },
    c: { isCorrect: false, studentAnswer: null },
  },
  result: {
    right: 1,
    total: 3,
    sections,
    skills: [],
    tokens: 0,
    predicted: { reading: 500, math: 500, total: 1000 },
  },
} as unknown as RunView;
const show = (free: boolean) =>
  render(
    <LevelCheckReport user={{ name: "Maya", email: null, free }} run={run} exitHref="/portal" />
  );

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

it("a Free student sees one Pro card, and its button opens the trial offer", () => {
  show(true);
  expect(screen.getAllByText(W.offerTitle)).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: W.trial }));
  expect(screen.getByText("the trial offer")).toBeTruthy();
});

it("a student with a plan sees no offer", () => {
  show(false);
  expect(screen.queryByText(W.offerTitle)).toBeNull();
  expect(screen.queryByRole("button", { name: W.trial })).toBeNull();
});

it("a Free student in a school's class is sold nothing, and leaves by the same way as any Free student", () => {
  render(
    <GivenBy who="school">
      <LevelCheckReport
        user={{ name: "Maya", email: null, free: true }}
        run={run}
        exitHref="/portal"
      />
    </GivenBy>
  );
  expect(screen.queryByText(W.offerTitle)).toBeNull();
  expect(screen.queryByRole("button", { name: W.trial })).toBeNull();
  expect(screen.queryByRole("button", { name: W.parent })).toBeNull();
  // the plan is shown whole, with no "more" to buy
  expect(plan.mock.calls.at(-1)![0]).not.toHaveProperty("onMore");
  expect(screen.getByRole("link", { name: W.portal }).getAttribute("href")).toBe("/portal");
});

it("every question is a button that says how it went and opens its review", () => {
  show(true);
  fireEvent.click(screen.getByRole("button", { name: W.review }));
  expect(screen.getByText("1 right, 1 missed")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Math, question 1: Not answered" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reading and Writing, question 2: Missed" }));
  expect(screen.getByText("question b")).toBeTruthy();
  // Next goes on into the other section, and stops at the last question
  fireEvent.click(screen.getByRole("button", { name: W.next }));
  expect(screen.getByText("question c")).toBeTruthy();
  expect(screen.queryByText("question b")).toBeNull();
  expect((screen.getByRole("button", { name: W.next }) as HTMLButtonElement).disabled).toBe(true);
});

// Taken on another device, the result forgot the goal and the SAT date the account keeps, and the plan ran 8
// weeks for a test 23 weeks away (gap G164, 2026-12-30)
it("plans for the goal and the SAT date the account keeps, before what this browser was told", () => {
  keepKnown({ goal: "1200", satDate: "2027-03-13" });
  const told = { goal: 1450, satDate: "2027-06-05", hours: 8, days: [1, 3, 5], classes: null };
  render(
    <LevelCheckReport user={{ name: "Maya", email: null, told }} run={run} exitHref="/portal" />
  );
  const asked = plan.mock.calls.at(-1)![0];
  expect(asked).toMatchObject({ satDate: "2027-06-05", hours: 8, days: [1, 3, 5], goal: 1450 });
});

it("plans for what this browser was told when the account keeps nothing", () => {
  const told = { goal: null, satDate: null, hours: null, days: null, classes: null };
  keepKnown({ goal: "1300", satDate: "2027-03-13", hours: 5 });
  render(
    <LevelCheckReport user={{ name: "Maya", email: null, told }} run={run} exitHref="/portal" />
  );
  expect(plan.mock.calls.at(-1)![0]).toMatchObject({
    satDate: "2027-03-13",
    hours: 5,
    days: null,
    goal: 1300,
  });
});
