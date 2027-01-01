// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Heard = (r: { client?: { lastAuthenticationStrategy: string | null } }) => void;
const clerk = vi.hoisted(() => ({
  say: undefined as Heard | undefined,
  stop: vi.fn(),
  addListener: (f: unknown) => {
    clerk.say = f as Heard;
    return clerk.stop;
  },
}));
vi.mock("@clerk/nextjs", () => ({ useClerk: () => clerk }));
import { LAST_WAY_KEY, lastWayOf, useLastWay } from "./last-way";

const says = (strategy: string | null) =>
  act(() => clerk.say?.({ client: { lastAuthenticationStrategy: strategy } }));

beforeEach(() => localStorage.clear());

describe("the way someone signed in last time", () => {
  it("knows Clerk's names for the three ways in, and no other", () => {
    expect(lastWayOf("oauth_google")).toBe("google");
    expect(lastWayOf("oauth_microsoft")).toBe("microsoft");
    for (const s of ["email_address", "email_code", "email_link", "password"])
      expect(lastWayOf(s)).toBe("email");
    for (const s of ["oauth_apple", "phone_code", "", null, undefined])
      expect(lastWayOf(s)).toBeNull();
  });

  it("says nothing on a first visit", () => {
    const { result } = renderHook(useLastWay);
    expect(result.current).toBeNull();
    says(null);
    expect(result.current).toBeNull();
    expect(localStorage.getItem(LAST_WAY_KEY)).toBeNull();
  });

  it("keeps Clerk's answer, so the next visit has it before Clerk is there", () => {
    const first = renderHook(useLastWay);
    says("oauth_microsoft");
    expect(first.result.current).toBe("microsoft");
    first.unmount();
    expect(clerk.stop).toHaveBeenCalled();
    expect(renderHook(useLastWay).result.current).toBe("microsoft");
  });

  it("follows Clerk where the two differ, and forgets a way Clerk no longer knows", () => {
    localStorage.setItem(LAST_WAY_KEY, "google");
    const { result } = renderHook(useLastWay);
    says(null);
    expect(result.current).toBeNull();
    expect(localStorage.getItem(LAST_WAY_KEY)).toBeNull();
  });

  it("does not move the badge while a sign-in is finishing", () => {
    const { result } = renderHook(useLastWay);
    says("oauth_google");
    says("email_code");
    expect(result.current).toBe("google");
  });

  it("ignores a stored word that is none of ours", () => {
    localStorage.setItem(LAST_WAY_KEY, "<b>");
    expect(renderHook(useLastWay).result.current).toBeNull();
  });
});
