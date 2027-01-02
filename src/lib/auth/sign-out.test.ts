import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AFTER_SIGN_OUT, signOutFully } from "./sign-out";

const assign = vi.fn();
beforeEach(() => {
  assign.mockClear();
  vi.stubGlobal("window", { location: { assign } });
});
afterEach(() => vi.unstubAllGlobals());

describe("signOutFully", () => {
  it("lets Clerk end the session, then loads the home page afresh", async () => {
    const order: string[] = [];
    assign.mockImplementation(() => order.push("home page loads"));
    const clerk = {
      signOut: vi.fn(async (after: () => void) => {
        order.push("session ended");
        after();
      }),
    };
    await signOutFully(clerk);
    expect(order).toEqual(["session ended", "home page loads"]);
    expect(assign).toHaveBeenCalledWith(AFTER_SIGN_OUT);
  });

  it("never hands the move to Clerk's in-page router", async () => {
    const clerk = { signOut: vi.fn(async () => {}) };
    await signOutFully(clerk);
    // a function, not { redirectUrl }: Clerk calls it instead of moving the page itself
    expect(clerk.signOut).toHaveBeenCalledWith(expect.any(Function));
  });

  it("still goes home when Clerk fails", async () => {
    const clerk = { signOut: vi.fn(async () => Promise.reject(new Error("offline"))) };
    await signOutFully(clerk);
    expect(assign).toHaveBeenCalledWith("/");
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
    const clerk = { signOut: vi.fn(async () => Promise.reject(new Error("offline"))) };
    await signOutFully(clerk, "/auth/sign-in", failed);
    expect(failed).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });
});
