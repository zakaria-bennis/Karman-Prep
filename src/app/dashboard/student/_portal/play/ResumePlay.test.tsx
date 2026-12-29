// @vitest-environment jsdom
// The portal's first look after a load reopens the activity this tab had open, for its own student
// only, and only once: a page that lives on never pulls the student back in.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const reopen = vi.hoisted(() => vi.fn());
const portal = vi.hoisted(() => ({ viewer: "user_a" as string | undefined }));
const net = vi.hoisted(() => ({ online: true }));
vi.mock("./usePlay", () => ({ usePlay: () => ({ layer: null, reopen }) }));
vi.mock("../portalData", () => ({ usePortalData: () => portal }));
vi.mock("@/lib/connection/online", () => ({ useBrowserOnline: () => net.online }));

const { ResumePlay } = await import("./ResumePlay");
const { putBack, recall, remember, take } = await import("./resume");
const { resetFirstLook } = await import("./resumeLook");

const daily = { kind: "daily" } as const;
const run = { kind: "run", runId: "8d7f0c1e-0000-4000-8000-000000000001", seed: "s" } as const;

beforeEach(() => {
  sessionStorage.clear();
  resetFirstLook();
  reopen.mockReset();
  reopen.mockReturnValue(true);
  portal.viewer = "user_a";
  net.online = true;
  document.documentElement.removeAttribute("data-resume-looked");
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

it("marks the first look on the page root, so a test can wait for it", () => {
  render(<ResumePlay />);
  expect(document.documentElement.getAttribute("data-resume-looked")).toBe("none");
  cleanup();
  resetFirstLook();
  remember("user_a", daily, run);
  render(<ResumePlay />);
  expect(document.documentElement.getAttribute("data-resume-looked")).toBe("reopening");
});

it("another layer already holds the screen: nothing opens, and it stays kept", () => {
  reopen.mockReturnValue(false);
  remember("user_a", daily, run);
  render(<ResumePlay />);
  expect(recall("user_a")?.reopen).toEqual(run);
});

it("put back for want of a connection: reopened once the connection comes back", () => {
  render(<ResumePlay />);
  // the layer could not reach Karman twice and put it back (PlayLayer)
  remember("user_a", daily, run);
  putBack(take("user_a")!);
  net.online = false;
  const shown = render(<ResumePlay />);
  expect(reopen).not.toHaveBeenCalled();
  net.online = true;
  shown.rerender(<ResumePlay />);
  expect(reopen).toHaveBeenCalledOnce();
  expect(reopen.mock.calls[0][0]).toMatchObject({ reopen: run });
});

it("the connection coming back never pulls in an activity nobody put back", () => {
  render(<ResumePlay />);
  remember("user_a", daily, run);
  net.online = false;
  const shown = render(<ResumePlay />);
  net.online = true;
  shown.rerender(<ResumePlay />);
  expect(reopen).not.toHaveBeenCalled();
});
