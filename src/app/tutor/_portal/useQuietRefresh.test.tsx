// @vitest-environment jsdom
// The tutor portal's data, read again behind the page on show: one read at a time, never through the router, and
// what was on the screen stays when a read fails.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TutorData } from "@/lib/tutor-portal/types";
import { usePortalData } from "./useQuietRefresh";

const at = (minute: number) =>
  ({ now: `2027-01-01T10:${String(minute).padStart(2, "0")}:00.000Z` }) as TutorData;
const reads: { ok: (data: TutorData | null) => void; fail: () => void }[] = [];
const ask = vi.fn(
  () =>
    new Promise((ok, no) =>
      reads.push({
        ok: (data) => ok({ ok: !!data, json: async () => data }),
        fail: () => no(new TypeError("Failed to fetch")),
      })
    )
);
beforeEach(() => {
  reads.length = 0;
  ask.mockClear();
  vi.stubGlobal("fetch", ask);
});
afterEach(() => vi.unstubAllGlobals());

const portal = (sample = false) =>
  renderHook(({ first }) => usePortalData(first, sample), { initialProps: { first: at(1) } });

it("reads at once, and shows what came", async () => {
  const { result } = portal();
  await act(async () => result.current[1]());
  expect(ask).toHaveBeenCalledWith("/api/tutor/portal", expect.anything());
  await act(async () => reads[0].ok(at(2)));
  expect(result.current[0]).toEqual(at(2));
});

it("reads one at a time: asked for three times meanwhile, it reads once more, and shows only that one", async () => {
  const { result } = portal();
  const again = result.current[1];
  await act(async () => again());
  await act(async () => (again(), again(), again()));
  expect(ask).toHaveBeenCalledOnce();
  // from before what was saved since
  await act(async () => reads[0].ok(at(2)));
  expect(result.current[0]).toEqual(at(1));
  expect(ask).toHaveBeenCalledTimes(2);
  await act(async () => reads[1].ok(at(3)));
  expect(result.current[0]).toEqual(at(3));
  expect(ask).toHaveBeenCalledTimes(2);
});

it("keeps what is there when a read fails, and makes it again when the connection is back", async () => {
  const { result } = portal();
  await act(async () => result.current[1]());
  await act(async () => reads[0].ok(null));
  expect(result.current[0]).toEqual(at(1));
  await act(async () => result.current[1]());
  await act(async () => reads[1].fail());
  expect(result.current[0]).toEqual(at(1));
  await act(async () => void window.dispatchEvent(new Event("online")));
  expect(ask).toHaveBeenCalledTimes(3);
  await act(async () => reads[2].ok(at(4)));
  expect(result.current[0]).toEqual(at(4));
  await act(async () => void window.dispatchEvent(new Event("online")));
  expect(ask).toHaveBeenCalledTimes(3);
});

it("shows the page's own data when that is newer, and never reads for made-up data", async () => {
  const { result, rerender } = portal();
  rerender({ first: at(5) });
  expect(result.current[0]).toEqual(at(5));
  const sample = portal(true);
  await act(async () => sample.result.current[1]());
  expect(ask).not.toHaveBeenCalled();
});
