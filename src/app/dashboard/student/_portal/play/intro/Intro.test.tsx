// @vitest-environment jsdom
// The last question's transition always ends, and says each of its three moments once: whatever becomes of the
// drawing, the student is left with the ending and nothing over it.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Run } from "./introKit";

type Given = Parameters<Run>[0];
const run = vi.hoisted(() => {
  const kept = { given: null as unknown, stopped: 0, made: (_: unknown) => () => {} };
  kept.made = (o) => {
    kept.given = o;
    return () => void kept.stopped++;
  };
  return kept;
});
vi.mock("./introSingularity", () => ({ singularity: run.made }));
vi.mock("./introShatter", () => ({ shatter: run.made }));
import { Intro } from "./Intro";

const given = () => run.given as Given;
const hide = (hidden: boolean) =>
  Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
let said: string[];
const start = () => {
  render(
    <Intro
      kind="singularity"
      card={document.createElement("div")}
      target={{ current: null }}
      onTaken={() => said.push("taken")}
      onLanded={() => said.push("landed")}
      onGone={() => said.push("gone")}
    />
  );
};
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  said = [];
  run.stopped = 0;
  hide(false);
});
afterEach(() => {
  cleanup();
  hide(false);
  vi.useRealTimers();
});

it("leaves a transition that runs as it should alone", () => {
  start();
  pass(400);
  expect(said).toEqual([]);
  given().onTaken();
  pass(1400);
  given().onLanded();
  pass(1900);
  given().onGone();
  pass(10_000);
  expect(said).toEqual(["taken", "landed", "gone"]);
  expect(run.stopped).toBe(0);
});

it("ends one that never starts, or that fails", () => {
  start();
  pass(3000);
  expect(said).toEqual(["taken", "landed", "gone"]);
  cleanup();
  said = [];
  start();
  given().onFail();
  expect(said).toEqual(["taken", "landed", "gone"]);
});

it("ends one whose pieces stand still, and hears nothing from it after", () => {
  start();
  given().onTaken();
  pass(2400);
  expect(said).toEqual(["taken", "landed", "gone"]);
  given().onLanded();
  given().onGone();
  expect(said).toHaveLength(3);
});

it("ends as the tab is left, and at once where it starts in one that is hidden", () => {
  start();
  given().onTaken();
  hide(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(said).toEqual(["taken", "landed", "gone"]);
  cleanup();
  said = [];
  start();
  pass(1);
  expect(said).toEqual(["taken", "landed", "gone"]);
});
