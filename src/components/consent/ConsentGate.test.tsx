// @vitest-environment jsdom

// The cookie card is decided in the browser now (the pages read no region while they are drawn): a kept
// choice needs no question; otherwise GET /api/consent says whether this visitor is asked. Until it
// answers, or if it fails, no card and nothing recorded.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const tracker = vi.hoisted(() => ({ siteDefault: [] as (boolean | null)[] }));
vi.mock("next/navigation", () => ({ usePathname: () => "/pricing" }));
vi.mock("@/components/analytics/AnalyticsTracker", () => ({
  default: ({ siteDefault }: { siteDefault: boolean | null }) => {
    tracker.siteDefault.push(siteDefault);
    return null;
  },
}));
vi.mock("@/components/portal/Fox", () => ({ Fox: () => null }));

import ConsentGate, { stateFromCookie } from "./ConsentGate";

const fetchMock = vi.fn();

function answer(state: string) {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ state }) });
}

async function draw() {
  render(<ConsentGate />);
  // let the question to the server and its answer settle
  await act(async () => {});
  await act(async () => {});
}

beforeEach(() => {
  tracker.siteDefault = [];
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  document.cookie = "karman_replay_consent=; max-age=0; path=/";
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ConsentGate", () => {
  it("shows the card where the visitor must be asked", async () => {
    answer("banner_show");
    await draw();
    expect(fetchMock).toHaveBeenCalledWith("/api/consent", expect.anything());
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(tracker.siteDefault.at(-1)).toBe(false);
  });

  it("shows no card where no one is asked, and lets the counter start", async () => {
    answer("banner_hidden");
    const told = vi.fn();
    window.addEventListener("karman:consent", told);
    await draw();
    window.removeEventListener("karman:consent", told);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tracker.siteDefault.at(-1)).toBe(true);
    expect(told).toHaveBeenCalledTimes(1);
  });

  it("where no one is asked, asks the server once in a visit, not on every page", async () => {
    answer("banner_hidden");
    await draw();
    cleanup();
    tracker.siteDefault = [];
    // the next page
    await draw();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tracker.siteDefault.at(-1)).toBe(true);
  });

  it("where the visitor must be asked, keeps nothing until they choose: every page asks again", async () => {
    answer("banner_show");
    await draw();
    cleanup();
    await draw();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sessionStorage.length).toBe(0);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("a choice in the cookie comes before what the visit remembers", async () => {
    answer("banner_hidden");
    await draw();
    cleanup();
    document.cookie = "karman_replay_consent=no; path=/";
    tracker.siteDefault = [];
    await draw();
    expect(tracker.siteDefault.every((d) => d !== true)).toBe(true);
  });

  it("asks the server nothing when the choice is kept in the cookie", async () => {
    document.cookie = "karman_replay_consent=no; path=/";
    await draw();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tracker.siteDefault.at(-1)).toBe(false);
  });

  it("shows no card and records nothing when the server cannot be asked", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    await draw();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tracker.siteDefault.every((d) => d !== true)).toBe(true);
  });

  it("reads only its own cookie", () => {
    expect(stateFromCookie("a=1; karman_replay_consent=yes; b=2")).toBe("consent_yes");
    expect(stateFromCookie("x_karman_replay_consent=yes")).toBeNull();
    expect(stateFromCookie("")).toBeNull();
  });
});
