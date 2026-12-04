// @vitest-environment jsdom
// The layer's `handedIn` shortcut: a Daily 10 whose read the start page already made (usePlay hands
// it in as `starting`) plays at once, even while Clerk has not loaded; one with nothing handed in
// waits for Clerk, and a Try again never reuses the handed-in read.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const clerk = vi.hoisted(() => ({ ready: false, who: undefined as string | null | undefined }));
const open = vi.hoisted(() => vi.fn());
vi.mock("./useClerkWho", () => ({
  useClerkWho: () => clerk,
  waitsForClerk: (kind: string) => kind === "daily",
}));
vi.mock("./openActivity", () => ({ openActivity: open }));
vi.mock("./readPlay", () => ({ readPlay: vi.fn(async () => ({ ok: false })) }));
vi.mock("@/app/learn/play-actions", () => ({ actionFinishStrategy: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("gsap", () => ({
  default: {
    timeline: () => ({ fromTo: vi.fn(), kill: vi.fn() }),
    fromTo: () => ({ kill: vi.fn() }),
    to: () => ({ kill: vi.fn() }),
    set: vi.fn(),
  },
}));
vi.mock("@/lib/painting/motion", () => ({ prefersStill: () => true }));
vi.mock("@/lib/analytics/speed", () => ({ speedStart: vi.fn(), speedEnd: vi.fn() }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));
vi.mock("./LocalPlay", () => ({
  LocalPlay: ({ topic }: { topic: string }) => <p>{`playing ${topic}`}</p>,
}));
vi.mock("./RunPlay", () => ({ RunPlay: () => <p>playing run</p> }));
vi.mock("./ChallengePlay", () => ({ ChallengePlay: () => null, ChallengeLook: () => null }));
vi.mock("./ActivityEnd", () => ({ ActivityEnd: () => null }));

const { PlayLayer } = await import("./PlayLayer");

const daily = { kind: "daily" } as const;
const opened = (title: string) => Promise.resolve({ kind: "local" as const, questions: [], title });

beforeEach(() => {
  clerk.ready = false;
  clerk.who = undefined;
  open.mockReset();
});
afterEach(cleanup);

it("plays a Daily 10 read handed in by its start page at once, before Clerk has loaded", async () => {
  render(<PlayLayer request={daily} starting={opened("handed in")} onClose={() => {}} />);
  await act(async () => {});
  expect(screen.getByText("playing handed in")).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
});

it("holds a Daily 10 with nothing handed in until Clerk has loaded", async () => {
  open.mockReturnValue(opened("read here"));
  const view = render(<PlayLayer request={daily} onClose={() => {}} />);
  await act(async () => {});
  expect(open).not.toHaveBeenCalled();
  expect(screen.queryByText(/playing/)).toBeNull();
  clerk.ready = true;
  clerk.who = "user_a";
  view.rerender(<PlayLayer request={daily} onClose={() => {}} />);
  await act(async () => {});
  expect(open).toHaveBeenCalledExactlyOnceWith(daily, "user_a");
  expect(screen.getByText("playing read here")).toBeTruthy();
});

it("opens every other activity at once, Clerk or not", async () => {
  open.mockReturnValue(opened("a set"));
  const set = { kind: "set", skillId: "k", skill: "K" } as const;
  render(<PlayLayer request={set} onClose={() => {}} />);
  await act(async () => {});
  expect(open).toHaveBeenCalledExactlyOnceWith(set, undefined);
});
