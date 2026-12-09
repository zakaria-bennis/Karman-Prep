// @vitest-environment jsdom
// The portal's first look after a load reopens the activity this tab had open, for its own student
// only, and only once: a page that lives on never pulls the student back in.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const reopen = vi.hoisted(() => vi.fn());
const portal = vi.hoisted(() => ({ viewer: "user_a" as string | undefined }));
vi.mock("./usePlay", () => ({ usePlay: () => ({ layer: null, reopen }) }));
vi.mock("../portalData", () => ({ usePortalData: () => portal }));

const { ResumePlay } = await import("./ResumePlay");
const { remember, resetFirstLook } = await import("./resume");

const daily = { kind: "daily" } as const;
const run = { kind: "run", runId: "8d7f0c1e-0000-4000-8000-000000000001", seed: "s" } as const;

beforeEach(() => {
  sessionStorage.clear();
  resetFirstLook();
  reopen.mockReset();
  portal.viewer = "user_a";
});
afterEach(cleanup);

it("reopens the kept activity for the student it belongs to", () => {
  remember("user_a", daily, run);
  render(<ResumePlay />);
  expect(reopen).toHaveBeenCalledOnce();
  expect(reopen.mock.calls[0][0]).toMatchObject({ request: daily, reopen: run });
});

it("takes the mark as it reopens: written again only once the quiz is on screen", () => {
  remember("user_a", daily, run);
  render(<ResumePlay />);
  // were the reopened quiz to crash the page now, the next load would land on the portal
  expect(sessionStorage.getItem("karman-play-open")).toBeNull();
});

it("never reopens another student's", () => {
  remember("user_a", daily, run);
  portal.viewer = "user_b";
  render(<ResumePlay />);
  expect(reopen).not.toHaveBeenCalled();
});

it("does nothing when nothing was open", () => {
  render(<ResumePlay />);
  expect(reopen).not.toHaveBeenCalled();
});

it("looks only once a page: kept again later on the same page, nothing reopens", () => {
  render(<ResumePlay />);
  cleanup();
  remember("user_a", daily, run);
  render(<ResumePlay />);
  expect(reopen).not.toHaveBeenCalled();
});
