// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ usePathname: () => "/pricing" }));
import AnalyticsTracker from "./AnalyticsTracker";
import { flush } from "@/lib/analytics/client";

const choose = (v: string) => {
  document.cookie = `karman_replay_consent=${v}; path=/`;
  act(() => void window.dispatchEvent(new Event("karman:consent")));
};
const ids = () =>
  [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) =>
    /karman-(aid|visit)/.test(k)
  );

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("Essentials only drops what was waiting and takes the visit ids out of the browser", () => {
  const sent = vi.fn(async (..._: unknown[]) => new Response("{}"));
  vi.stubGlobal("fetch", sent);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  render(<AnalyticsTracker siteDefault={false} />);
  flush();
  expect([sent.mock.calls.length, ids()]).toEqual([0, []]);
  choose("yes");
  flush();
  expect(sent).toHaveBeenCalledTimes(1);
  expect(ids().length).toBe(2);
  choose("no");
  flush();
  expect(sent).toHaveBeenCalledTimes(1);
  expect(ids()).toEqual([]);
});
