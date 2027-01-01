// @vitest-environment jsdom
// The level check, made ready before it is pressed (Flows.tsx, components/level-check/ahead.ts): one the
// student has not started asks for its press; one they have opens on the questions.
import { act, cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RunView } from "@/lib/assembler/run-types";

const startCheck = vi.fn();
const begunCheck = vi.fn(async () => ({ ok: true }));
vi.mock("@/app/learn/quiz-run-actions", () => ({
  actionStartDiagnostic: (input: unknown) => startCheck(input),
  actionDiagnosticBegun: () => begunCheck(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }) }));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));
vi.mock("./FlowFrame", () => ({
  FlowFrame: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Message: ({
    title,
    action,
  }: {
    title: string;
    action: { onClick?: () => void; label: string };
  }) => (
    <div>
      <h1>{title}</h1>
      <button type="button" onClick={action.onClick}>
        {action.label}
      </button>
    </div>
  ),
}));
type Props = {
  initial?: RunView | null;
  ahead?: () => Promise<{ ok: boolean; value: RunView }>;
  onBegin?: (run: RunView) => void;
  intro: (start: () => void, pending: boolean) => ReactNode;
};
vi.mock("./RunPlayer", () => ({
  RunPlayer: ({ initial, ahead, onBegin, intro }: Props) =>
    initial ? (
      <p>the questions</p>
    ) : (
      <div data-ahead={String(!!ahead)}>
        {intro(() => void ahead?.().then((r) => onBegin?.(r.value)), false)}
      </div>
    ),
}));

import { DiagnosticFlow } from "./Flows";

const user = {} as Parameters<typeof DiagnosticFlow>[0]["user"];
const run = (more: Partial<RunView> = {}) =>
  ({ id: "r1", kind: "diagnostic", answered: 0, completedAt: null, ...more }) as RunView;

beforeEach(() => {
  localStorage.clear();
  startCheck.mockReset();
  begunCheck.mockClear();
});
afterEach(cleanup);

it("one made ready and never started asks for its press, which is then remembered", async () => {
  render(<DiagnosticFlow user={user} saved={run()} />);
  expect(screen.queryByText("the questions")).toBeNull();
  await act(async () => screen.getByRole("button", { name: "Start my level check" }).click());
  // the run that came with the page is used: nothing is asked of the server again
  expect(startCheck).not.toHaveBeenCalled();
  expect(begunCheck).toHaveBeenCalledOnce();
  cleanup();
  render(<DiagnosticFlow user={user} saved={run()} />);
  expect(screen.getByText("the questions")).toBeTruthy();
});

it("one with an answer in it, or finished, opens without asking", () => {
  render(<DiagnosticFlow user={user} saved={run({ answered: 3 })} />);
  expect(screen.getByText("the questions")).toBeTruthy();
  cleanup();
  // answered on another device, in a section not handed in yet
  render(<DiagnosticFlow user={user} saved={run({ picked: { q1: { answer: "A", at: null } } })} />);
  expect(screen.getByText("the questions")).toBeTruthy();
  cleanup();
  render(<DiagnosticFlow user={user} saved={run({ completedAt: "2026-12-22T10:00:00Z" })} />);
  expect(screen.getByText("the questions")).toBeTruthy();
});

it("a retake is never made ready ahead: asking for it uses it up", () => {
  const { container } = render(<DiagnosticFlow user={user} saved={null} retake />);
  expect(container.querySelector("[data-ahead='false']")).toBeTruthy();
  expect(startCheck).not.toHaveBeenCalled();
});
