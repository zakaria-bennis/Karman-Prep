// A page left open across a deploy reloads once, never twice, and only for errors that mean its code
// is out of date (incident 2026-12-05).
import { describe, expect, it, vi } from "vitest";
import {
  RELOAD_GAP_MS,
  RELOAD_KEY,
  actionNotFound,
  isSkewError,
  mayReload,
  reloadOnce,
} from "./skew";

function memoryStorage() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    kept,
  };
}

function named(name: string, message = "") {
  const error = new Error(message);
  error.name = name;
  return error;
}

describe("isSkewError", () => {
  it("knows a chunk that will not load", () => {
    expect(
      isSkewError(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/a.js"))
    ).toBe(true);
    expect(
      isSkewError(new Error("Failed to load chunk /_next/static/chunks/0abc.js from module 123"))
    ).toBe(true);
    expect(isSkewError(new Error("Loading chunk 482 failed."))).toBe(true);
    expect(isSkewError(new Error("Loading CSS chunk 12 failed."))).toBe(true);
    expect(
      isSkewError(new TypeError("Failed to fetch dynamically imported module: https://x/a.js"))
    ).toBe(true);
    expect(isSkewError(new TypeError("Importing a module script failed."))).toBe(true);
  });

  it("knows a Server Action the server no longer has", () => {
    expect(isSkewError(named("UnrecognizedActionError"))).toBe(true);
    expect(
      isSkewError(new Error('Server Action "7f3a" was not found on the server. \nRead more: …'))
    ).toBe(true);
    expect(isSkewError(new Error('Failed to find Server Action "7f3a".'))).toBe(true);
  });

  it("counts a server answer cut off halfway only when asked (the error screens)", () => {
    expect(isSkewError(new Error("Connection closed."), { cutOff: true })).toBe(true);
    expect(isSkewError(new Error("Connection closed."))).toBe(false);
    expect(isSkewError(new Error("Connection closed by the database"), { cutOff: true })).toBe(
      false
    );
  });

  it("ignores every other error", () => {
    expect(isSkewError(new Error("Cannot read properties of undefined (reading 'map')"))).toBe(
      false
    );
    expect(isSkewError(new TypeError("Failed to fetch"))).toBe(false);
    expect(isSkewError(named("AbortError", "The operation was aborted."))).toBe(false);
    expect(isSkewError(new Error("An error occurred in the Server Components render."))).toBe(
      false
    );
    expect(isSkewError("Loading chunk 1 failed")).toBe(false);
    expect(isSkewError(null)).toBe(false);
    expect(isSkewError(undefined)).toBe(false);
  });
});

describe("actionNotFound", () => {
  const action = new Headers({ "next-action": "7f3a", accept: "text/x-component" });

  it("is true for a Server Action the server does not know", () => {
    expect(actionNotFound(action, new Headers({ "x-nextjs-action-not-found": "1" }))).toBe(true);
  });

  it("is false for an action the server ran, and for any other request", () => {
    expect(actionNotFound(action, new Headers({ "content-type": "text/x-component" }))).toBe(false);
    expect(
      actionNotFound(new Headers({ rsc: "1" }), new Headers({ "x-nextjs-action-not-found": "1" }))
    ).toBe(false);
    expect(actionNotFound(new Headers(), new Headers())).toBe(false);
  });
});

describe("reloadOnce", () => {
  it("reloads the first time and remembers when", () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    expect(reloadOnce({ storage, now: 1_000_000, reload })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(storage.kept.get(RELOAD_KEY)).toBe("1000000");
  });

  it("never reloads twice in a row, however often it is asked", () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    const now = 5_000_000;
    reloadOnce({ storage, now, reload });
    for (let i = 1; i <= 20; i++) reloadOnce({ storage, now: now + i * 1000, reload });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("may reload again for a later deploy, once the gap has passed", () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    reloadOnce({ storage, now: 0 + 1, reload });
    expect(reloadOnce({ storage, now: 1 + RELOAD_GAP_MS - 1, reload })).toBe(false);
    expect(reloadOnce({ storage, now: 1 + RELOAD_GAP_MS, reload })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("never reloads without storage to remember it in", () => {
    const reload = vi.fn();
    expect(reloadOnce({ storage: null, now: 1, reload })).toBe(false);
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(reloadOnce({ storage: broken, now: 1, reload })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("mayReload", () => {
  it("allows a first reload, and one after unreadable or old notes", () => {
    expect(mayReload(null, 10)).toBe(true);
    expect(mayReload("not a time", 10)).toBe(true);
    expect(mayReload("0", RELOAD_GAP_MS)).toBe(true);
  });

  it("refuses within the gap, and when the clock was set back", () => {
    expect(mayReload("1000", 1000 + RELOAD_GAP_MS - 1)).toBe(false);
    expect(mayReload("9000", 1000)).toBe(false);
  });
});
