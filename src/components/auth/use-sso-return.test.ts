// @vitest-environment jsdom
// Back from Google or Microsoft (use-sso-return.ts): what is finished, and where the page is told to go.
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ok = { error: null };
const finalize = () =>
  vi.fn(async ({ navigate }: { navigate: (p: { decorateUrl: (u: string) => string }) => void }) => {
    navigate({ decorateUrl: (u) => `${u}#dressed` });
    return ok;
  });
const signIn = {
  status: "needs_identifier",
  isTransferable: false,
  supportedFirstFactors: [] as { strategy: string }[],
  existingSession: undefined as { sessionId: string } | undefined,
  create: vi.fn(),
  finalize: finalize(),
};
const signUp = {
  status: "missing_requirements",
  isTransferable: false,
  existingSession: undefined as { sessionId: string } | undefined,
  create: vi.fn(),
  finalize: finalize(),
};
const clerk = { loaded: true, setActive: vi.fn() };
vi.mock("@clerk/nextjs", () => ({
  useClerk: () => clerk,
  useSignIn: () => ({ signIn }),
  useSignUp: () => ({ signUp }),
}));

import { useSsoReturn } from "./use-sso-return";

const on = { onApp: vi.fn(), onSignIn: vi.fn(), onSignUp: vi.fn(), onNothing: vi.fn() };
const called = () =>
  Object.entries(on)
    .filter(([, f]) => f.mock.calls.length)
    .map(([name]) => name);

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(signIn, { status: "needs_identifier", isTransferable: false });
  Object.assign(signUp, { status: "missing_requirements", isTransferable: false });
  signIn.create.mockResolvedValue(ok);
  signUp.create.mockResolvedValue(ok);
});
afterEach(cleanup);

describe("back from Google or Microsoft", () => {
  it("an account that exists is signed in", async () => {
    signIn.status = "complete";
    renderHook(() => useSsoReturn(on));
    await waitFor(() => expect(called()).toEqual(["onApp"]));
    expect(on.onApp.mock.calls[0][0]("/onboarding?saved=1")).toBe("/onboarding?saved=1#dressed");
  });

  it("an email with no account becomes a new account, with no second form", async () => {
    signIn.isTransferable = true;
    signUp.create.mockImplementation(async () => {
      signUp.status = "complete";
      return ok;
    });
    renderHook(() => useSsoReturn(on));
    await waitFor(() => expect(called()).toEqual(["onApp"]));
    expect(signUp.create).toHaveBeenCalledWith({ transfer: true });
    expect(signUp.finalize).toHaveBeenCalledTimes(1);
  });

  it("a new account that still needs a detail is handed on", async () => {
    signIn.isTransferable = true;
    renderHook(() => useSsoReturn(on));
    await waitFor(() => expect(called()).toEqual(["onSignUp"]));
  });

  it("a sign-in that needs a second factor is handed on", async () => {
    signIn.status = "needs_second_factor";
    renderHook(() => useSsoReturn(on));
    await waitFor(() => expect(called()).toEqual(["onSignIn"]));
  });

  it("nothing to finish (the provider's page was closed) says so, as does a failed request", async () => {
    renderHook(() => useSsoReturn(on));
    await waitFor(() => expect(called()).toEqual(["onNothing"]));
    vi.clearAllMocks();
    signIn.isTransferable = true;
    signUp.create.mockRejectedValue(new TypeError("Failed to fetch"));
    renderHook(() => useSsoReturn(on));
    await waitFor(() => expect(called()).toEqual(["onNothing"]));
  });
});
