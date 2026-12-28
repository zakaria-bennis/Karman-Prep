// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const loaded = vi.hoisted(() => vi.fn());
const portal = vi.hoisted(() => ({ now: { viewer: "user_a" } as { viewer: string } | null }));
vi.mock("../portalData", () => ({ usePortalData: () => portal.now }));
vi.mock("./ResumePlay", () => {
  loaded();
  return { ResumePlay: () => <p>back in it</p> };
});
const { PlayViewer } = await import("./playViewer");
const { ResumeIfKept } = await import("./ResumeIfKept");
const { KEPT_KEY, firstLook, resetFirstLook } = await import("./resumeLook");

beforeEach(() => {
  sessionStorage.clear();
  resetFirstLook();
  portal.now = { viewer: "user_a" };
});
afterEach(cleanup);

it("loads nothing when nothing was open, and the look is spent", () => {
  render(<ResumeIfKept />);
  expect(document.documentElement).toHaveAttribute("data-resume-looked", "none");
  expect(loaded).not.toHaveBeenCalled();
  expect(firstLook()).toBe(false);
});

it("brings back what was left open", async () => {
  sessionStorage.setItem(KEPT_KEY, "{}");
  render(<ResumeIfKept />);
  expect(await screen.findByText("back in it")).toBeInTheDocument();
});

// the exam pages stand outside the portal: no portal data, only the id the server hands them
const onExamPage = () =>
  render(
    <PlayViewer who="user_a">
      <ResumeIfKept examOnly />
    </PlayViewer>
  );

it("an exam page brings back the review of an exam's mistakes", async () => {
  portal.now = null;
  sessionStorage.setItem(KEPT_KEY, JSON.stringify({ request: { kind: "review", exam: 3 } }));
  onExamPage();
  expect(await screen.findByText("back in it")).toBeInTheDocument();
});

it("an exam page leaves anything else for the portal", async () => {
  portal.now = null;
  sessionStorage.setItem(KEPT_KEY, JSON.stringify({ request: { kind: "daily" } }));
  onExamPage();
  await Promise.resolve();
  expect(screen.queryByText("back in it")).toBeNull();
  expect(sessionStorage.getItem(KEPT_KEY)).not.toBeNull();
  // the look is still to come: the portal reopens it
  expect(firstLook()).toBe(true);
});
