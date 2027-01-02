// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AFTER_SIGN_OUT, afterTheirs, isLeaving, signOutFully, stayHere } from "./sign-out";

const assign = vi.fn();
let online = true;
beforeEach(() => {
  online = true;
  assign.mockReset();
  localStorage.clear();
  vi.stubGlobal("location", { assign });
  vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);
});
afterEach(() => {
  stayHere();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.karmanSession = undefined;
});
const shown = () => document.documentElement.dataset.leaving;
const session = { id: "sess_1" };

describe("a page that finishes the last person's sign-out", () => {
  const opened = (pathname: string, type: string, search = "") => {
    vi.stubGlobal("location", { assign, pathname, search });
    vi.stubGlobal("performance", { getEntriesByType: () => [{ type }] });
    return afterTheirs();
  };
  it("brings the next person to sign in, which they came for", () => {
    expect(opened("/dashboard/parent", "navigate")).toBe("/auth/sign-in");
    expect(opened("/auth/sign-up", "navigate", "?redirect_url=/call")).toBe(
      "/auth/sign-up?redirect_url=/call"
    );
  });
  it("goes home after Back, and from a public page", () => {
    expect(opened("/dashboard/parent", "back_forward")).toBe(AFTER_SIGN_OUT);
    expect(opened("/call", "navigate")).toBe(AFTER_SIGN_OUT);
  });
});

describe("signOutFully", () => {
  it("lets Clerk end the session, then loads the home page afresh", async () => {
    const order: string[] = [];
    assign.mockImplementation(() => order.push("home page loads"));
    const clerk = {
      session,
      signOut: vi.fn(async (after: () => void) => {
        expect(isLeaving("sess_1")).toBe(true);
        order.push("session ended");
        after();
      }),
    };
    await signOutFully(clerk);
    expect(order).toEqual(["session ended", "home page loads"]);
    expect(assign).toHaveBeenCalledWith(AFTER_SIGN_OUT);
  });

  it("takes what the server could sign them in again with, before the next page is asked for", async () => {
    document.cookie = "__clerk_handshake=old; Path=/";
    assign.mockImplementation(() => expect(document.cookie).not.toContain("__clerk_handshake"));
    await signOutFully({ session, signOut: async (after) => after() });
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("never hands the move to Clerk's in-page router", async () => {
    const clerk = { signOut: vi.fn(async () => {}) };
    await signOutFully(clerk);
    // a function, not { redirectUrl }: Clerk calls it instead of moving the page itself
    expect(clerk.signOut).toHaveBeenCalledWith(expect.any(Function));
  });

  it("still goes home when Clerk fails, and the next page knows it has to finish", async () => {
    const clerk = { session, signOut: vi.fn(async () => Promise.reject(new Error("down"))) };
    await signOutFully(clerk);
    expect(assign).toHaveBeenCalledWith("/");
    expect(isLeaving("sess_1")).toBe(true);
    // a new sign-in is another session
    expect(isLeaving("sess_2")).toBe(false);
  });

  it("leaves nobody's chat words in the tab, also when the page keeps them once more", async () => {
    const kept = Object.create({
      removeItem(this: Record<string, string>, key: string) {
        delete this[key];
      },
    }) as Record<string, string>;
    vi.stubGlobal("sessionStorage", kept);
    let goes = () => {};
    vi.stubGlobal("window", {
      location: { assign },
      addEventListener: (_: string, run: () => void) => (goes = run),
    });
    const words = () =>
      Object.assign(kept, { "kp-chat-unsent": "x", "kp:chat-open:user_a": "y", other: "z" });
    words();
    await signOutFully({ signOut: async (after) => after() });
    expect(Object.keys(kept)).toEqual(["other"]);
    words();
    goes();
    expect(Object.keys(kept)).toEqual(["other"]);
  });

  it("goes nowhere when Clerk fails and the page has its own answer to that", async () => {
    const failed = vi.fn();
    const clerk = { session, signOut: vi.fn(async () => Promise.reject(new Error("down"))) };
    await signOutFully(clerk, "/auth/sign-in", failed);
    expect(failed).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
    expect(shown()).toBeUndefined();
    expect(isLeaving("sess_1")).toBe(false);
  });

  it("without a connection says so, and signs out when it is back", async () => {
    online = false;
    const clerk = {
      session,
      signOut: vi.fn(async (after: () => void) =>
        online ? after() : Promise.reject(new Error("offline"))
      ),
    };
    const done = signOutFully(clerk, "/", vi.fn());
    await Promise.resolve();
    expect(shown()).toBe("offline");
    expect(assign).not.toHaveBeenCalled();
    online = true;
    window.dispatchEvent(new Event("online"));
    await done;
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("is asked again when no answer comes", async () => {
    vi.useFakeTimers();
    let asked = 0;
    const clerk = {
      session,
      signOut: (after: () => void) =>
        ++asked === 1 ? new Promise(() => {}) : Promise.resolve(after()),
    };
    const done = signOutFully(clerk);
    await vi.advanceTimersByTimeAsync(10_000);
    await done;
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("pressed before Clerk knows the session, it is noted all the same", () => {
    window.karmanSession = () => ({ sid: "sess_1" });
    void signOutFully({ session: undefined, signOut: () => new Promise(() => {}) });
    expect(isLeaving("sess_1")).toBe(true);
  });

  it("never ends the session of the next person, signed in while it was still on its way", async () => {
    vi.useFakeTimers();
    let sid = "sess_1";
    window.karmanSession = () => ({ sid });
    const signOut = vi.fn(() => new Promise(() => {}));
    void signOutFully({ session, signOut });
    sid = "sess_2";
    await vi.advanceTimersByTimeAsync(60_000);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("refused because another tab has ended it, the page is left, not shown again", async () => {
    window.karmanSession = () => null;
    const failed = vi.fn();
    await signOutFully({ session, signOut: () => Promise.reject(new Error("gone")) }, "/", failed);
    expect(assign).toHaveBeenCalledWith("/");
    expect(failed).not.toHaveBeenCalled();
  });
});
