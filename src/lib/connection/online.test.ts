import { afterEach, describe, expect, it, vi } from "vitest";
import {
  COULD_NOT_REACH,
  OFFLINE_WAIT,
  PROBE_TIMEOUT_MS,
  PROBE_URL,
  failedToReach,
  isOnline,
  nextNotice,
  reachable,
} from "./online";

describe("isOnline", () => {
  it("is false only when the browser is certain", () => {
    expect(isOnline({ onLine: false })).toBe(false);
    expect(isOnline({ onLine: true })).toBe(true);
    expect(isOnline(undefined)).toBe(true);
  });
});

describe("nextNotice", () => {
  it("says offline whenever the connection is gone", () => {
    expect(nextNotice("none", false)).toBe("offline");
    expect(nextNotice("back", false)).toBe("offline");
  });

  it("says back online only after offline was shown", () => {
    expect(nextNotice("offline", true)).toBe("back");
    expect(nextNotice("none", true)).toBe("none");
    expect(nextNotice("back", true)).toBe("back");
  });
});

describe("failedToReach", () => {
  it("names the lost connection when that is the cause", () => {
    expect(failedToReach(false)).toBe(OFFLINE_WAIT);
    expect(failedToReach(true)).toBe(COULD_NOT_REACH);
  });
});

describe("reachable: whether Karman answers at all", () => {
  afterEach(() => vi.useRealTimers());
  const answering = (status: number) => vi.fn(async () => new Response(null, { status }));

  it("any answer, even a refusal from the site lock, means the network is there", async () => {
    for (const status of [200, 401, 404, 500])
      expect(await reachable(answering(status))).toBe(true);
  });

  it("asks the network itself: a HEAD to the public page, past every cache", async () => {
    const fetcher = answering(200);
    await reachable(fetcher);
    expect(fetcher).toHaveBeenCalledWith(
      PROBE_URL,
      expect.objectContaining({ method: "HEAD", cache: "no-store", credentials: "omit" })
    );
  });

  it("a request that never reached a server means no connection", async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError("Load failed");
    });
    expect(await reachable(fetcher)).toBe(false);
  });

  it("a request someone else cancelled is no evidence (the page is leaving)", async () => {
    const fetcher = vi.fn(async () => {
      throw new DOMException("The operation was aborted.", "AbortError");
    });
    expect(await reachable(fetcher)).toBe(true);
  });

  it("no answer in time is no connection, though the time limit itself aborts the request", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_ok, fail) =>
          init?.signal?.addEventListener("abort", () =>
            fail(new DOMException("The operation was aborted.", "AbortError"))
          )
        )
    );
    const asked = reachable(fetcher as typeof fetch);
    await vi.advanceTimersByTimeAsync(PROBE_TIMEOUT_MS);
    expect(await asked).toBe(false);
  });
});
