// @vitest-environment jsdom
// Making an account from inside a form of ours (use-account-flow.ts): what each press asks of Clerk,
// and what the form is told. Clerk is played by a stand-in with the same calls.
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ok = { error: null };
/** A refusal the way Clerk's server gives it: one general code, and the real one in a list. */
const refused = (code: string) => ({ error: { code: "api_response_error", errors: [{ code }] } });
const clerk = {
  loaded: true,
  isSignedIn: false,
  client: { reload: vi.fn(), signedInSessions: [] as object[] },
};
const signUp = {
  status: "missing_requirements",
  missingFields: ["password"] as string[],
  create: vi.fn(),
  password: vi.fn(),
  finalize: vi.fn(),
  verifications: { sendEmailCode: vi.fn(), verifyEmailCode: vi.fn() },
};
const signIn = {
  status: "needs_first_factor",
  sso: vi.fn(),
  reset: vi.fn(),
  finalize: vi.fn(),
  emailCode: { sendCode: vi.fn(), verifyCode: vi.fn() },
};
const now: { signIn: object } = { signIn };
vi.mock("@clerk/nextjs", () => ({
  useClerk: () => clerk,
  useSignIn: () => ({ signIn: now.signIn }),
  useSignUp: () => ({ signUp }),
}));

import { accountProblem, useAccountFlow } from "./use-account-flow";

const GOOD_PASSWORD = "Correct-horse-42-battery";
const leave = vi.fn();
const load = vi.fn();
const flow = () =>
  renderHook(() =>
    useAccountFlow({
      after: "/onboarding?saved=1",
      callback: "/onboarding/sso-callback",
      leave,
      load,
    })
  );
/** Clerk hands finalize a way to dress the address; the stand-in leaves it as it is. */
const finishes = (attempt: { finalize: ReturnType<typeof vi.fn> }) =>
  attempt.finalize.mockImplementation(
    async ({ navigate }: { navigate: (p: { decorateUrl: (u: string) => string }) => void }) => {
      navigate({ decorateUrl: (u) => u });
      return ok;
    }
  );

beforeEach(() => {
  vi.clearAllMocks();
  clerk.loaded = true;
  clerk.isSignedIn = false;
  clerk.client.signedInSessions = [];
  signUp.status = "missing_requirements";
  signUp.missingFields = ["password"];
  signIn.status = "needs_first_factor";
  for (const f of [
    signUp.create,
    signUp.password,
    signUp.verifications.sendEmailCode,
    signUp.verifications.verifyEmailCode,
    signIn.sso,
    signIn.emailCode.sendCode,
    signIn.emailCode.verifyCode,
  ])
    f.mockResolvedValue(ok);
  finishes(signUp);
  finishes(signIn);
});
afterEach(cleanup);

describe("a new email", () => {
  it("is asked for a password, then the emailed code, then lands signed in", async () => {
    const { result } = flow();
    await act(() => result.current.submitEmail("  maya@example.com "));
    expect(signUp.create).toHaveBeenCalledWith({ emailAddress: "maya@example.com" });
    expect(result.current.stage).toBe("password");
    expect(result.current.returning).toBe(false);

    await act(() => result.current.submitPassword(GOOD_PASSWORD));
    expect(signUp.password).toHaveBeenCalledWith({
      emailAddress: "maya@example.com",
      password: GOOD_PASSWORD,
    });
    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledTimes(1);
    expect(result.current.stage).toBe("code");

    signUp.verifications.verifyEmailCode.mockImplementation(async () => {
      signUp.status = "complete";
      return ok;
    });
    await act(() => result.current.submitCode("123456"));
    expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledWith({ code: "123456" });
    expect(leave).toHaveBeenCalledWith("/onboarding?saved=1");
    // the page is leaving: the button stays busy, so it cannot be pressed again
    expect(result.current.busy).toBe("code");
  });

  it("skips the password when Clerk does not require one", async () => {
    signUp.missingFields = [];
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledTimes(1);
    expect(result.current.stage).toBe("code");
  });

  it("holds a password that misses a rule, and never sends it", async () => {
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    await act(() => result.current.submitPassword("tooshort"));
    expect(signUp.password).not.toHaveBeenCalled();
    expect(result.current.problem).toBe("password");
    expect(result.current.stage).toBe("password");
  });

  it("never asks Clerk about something that is not an email", async () => {
    const { result } = flow();
    await act(() => result.current.submitEmail("maya"));
    expect(signUp.create).not.toHaveBeenCalled();
    expect(result.current.problem).toBe("email");
  });
});

describe("an email that already has an account", () => {
  it("signs in on the same step, with an emailed code", async () => {
    signUp.create.mockResolvedValue(refused("form_identifier_exists"));
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    expect(signIn.emailCode.sendCode).toHaveBeenCalledWith({ emailAddress: "maya@example.com" });
    expect(result.current.stage).toBe("code");
    expect(result.current.returning).toBe(true);

    signIn.emailCode.verifyCode.mockImplementation(async () => {
      signIn.status = "complete";
      return ok;
    });
    await act(() => result.current.submitCode("654321"));
    expect(signUp.verifications.verifyEmailCode).not.toHaveBeenCalled();
    expect(leave).toHaveBeenCalledWith("/onboarding?saved=1");
  });

  it("hands a sign-in with a step this form lacks to the sign-in page, to come back after", async () => {
    signUp.create.mockResolvedValue(refused("form_identifier_exists"));
    signIn.emailCode.verifyCode.mockImplementation(async () => {
      signIn.status = "needs_second_factor";
      return ok;
    });
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    await act(() => result.current.submitCode("654321"));
    expect(leave).toHaveBeenCalledWith("/auth/sign-in?redirect_url=%2Fonboarding%3Fsaved%3D1");
  });
});

describe("the emailed code", () => {
  const atCode = async () => {
    signUp.missingFields = [];
    const hook = flow();
    await act(() => hook.result.current.submitEmail("maya@example.com"));
    return hook;
  };

  it("says a wrong code, an expired one and too many tries apart, and stays on the step", async () => {
    const { result } = await atCode();
    for (const [code, problem] of [
      ["form_code_incorrect", "code"],
      ["verification_expired", "expired"],
      ["verification_failed", "tries"],
    ] as const) {
      signUp.verifications.verifyEmailCode.mockResolvedValue(refused(code));
      await act(() => result.current.submitCode("111111"));
      expect(result.current.problem).toBe(problem);
      expect(result.current.stage).toBe("code");
      expect(result.current.busy).toBeNull();
    }
    expect(leave).not.toHaveBeenCalled();
  });

  it("sends a new one, and says so", async () => {
    const { result } = await atCode();
    await act(() => result.current.sendAgain());
    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledTimes(2);
    expect(result.current.sentAgain).toBe(true);
    expect(result.current.problem).toBeNull();
  });

  it("signs in when the account was finished on another device meanwhile", async () => {
    // the code is taken, and the sign-up still makes no account
    const typed = await atCode();
    await act(() => typed.result.current.submitCode("111111"));
    expect(signIn.emailCode.sendCode).toHaveBeenCalledWith({ emailAddress: "maya@example.com" });
    expect(typed.result.current).toMatchObject({ returning: true, sentAgain: true, problem: null });

    const again = await atCode();
    signUp.verifications.sendEmailCode.mockResolvedValue(refused("verification_already_verified"));
    await act(() => again.result.current.sendAgain());
    expect(again.result.current).toMatchObject({ returning: true, sentAgain: true, problem: null });
  });

  it("says it was our fault when there is no such account either", async () => {
    const { result } = await atCode();
    signIn.emailCode.sendCode.mockResolvedValue(refused("form_identifier_not_found"));
    signUp.verifications.verifyEmailCode.mockResolvedValue(refused("internal_error"));
    await act(() => result.current.submitCode("111111"));
    expect(result.current).toMatchObject({ returning: false, problem: "other", stage: "code" });
  });

  it("goes back to the ways in for a different email", async () => {
    const { result } = await atCode();
    act(() => result.current.startOver());
    expect(result.current.stage).toBe("start");
  });
});

describe("Google and Microsoft", () => {
  it("leave for the provider and come back to the flow's own page, never the sign-in pages", async () => {
    const { result } = flow();
    await act(() => result.current.withProvider("google"));
    expect(signIn.sso).toHaveBeenCalledWith({
      strategy: "oauth_google",
      redirectUrl: "/onboarding?saved=1",
      redirectCallbackUrl: "/onboarding/sso-callback",
    });
    expect(result.current.busy).toBe("google");
  });

  it("open again after a cancel: the canceled way in is let go first", async () => {
    const { result } = flow();
    await act(() => result.current.withProvider("google"));
    expect(signIn.reset.mock.invocationCallOrder[0]).toBeLessThan(
      signIn.sso.mock.invocationCallOrder[0]
    );
  });

  it("go out with the fresh one Clerk hands over, never with the one let go", async () => {
    const old = { ...signIn, id: "sia_old", sso: vi.fn() };
    now.signIn = old;
    signIn.reset.mockImplementationOnce(async () => {
      setTimeout(() => (now.signIn = signIn), 60);
      return ok;
    });
    const { result, rerender } = flow();
    const pressed = result.current.withProvider("google");
    await vi.waitFor(() => expect(now.signIn).toBe(signIn));
    rerender();
    await act(() => pressed);
    expect(old.sso).not.toHaveBeenCalled();
    expect(signIn.sso).toHaveBeenCalledTimes(1);
  });

  it("give the form back when the browser never left", async () => {
    vi.useFakeTimers();
    const { result } = flow();
    await act(() => result.current.withProvider("google"));
    expect(result.current.busy).toBe("google");
    act(() => void vi.advanceTimersByTime(15_000));
    vi.useRealTimers();
    expect(result.current.busy).toBeNull();
    expect(result.current.problem).toBe("provider");
  });

  it("say so when the provider could not be opened", async () => {
    signIn.sso.mockResolvedValue({ error: { code: "oauth_access_denied" } });
    const { result } = flow();
    await act(() => result.current.withProvider("microsoft"));
    expect(result.current.problem).toBe("provider");
    expect(result.current.busy).toBeNull();
  });
});

describe("when something goes wrong", () => {
  it("a request that never reached Clerk is said, not thrown at the page", async () => {
    signUp.create.mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    expect(result.current.problem).toBe("offline");
    expect(result.current.busy).toBeNull();
  });

  it("with no connection it says so, and never asks for a code that was not sent", async () => {
    // Clerk itself answers "no error" when the browser is offline
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    signUp.missingFields = [];
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    expect(signUp.create).not.toHaveBeenCalled();
    expect(result.current.problem).toBe("offline");
    expect(result.current.stage).toBe("start");
    online.mockRestore();
  });

  it("asks for no code when the connection drops while it is being sent", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    signUp.verifications.sendEmailCode.mockImplementation(async () => {
      online.mockReturnValue(false);
      return ok;
    });
    await act(() => result.current.submitPassword(GOOD_PASSWORD));
    expect(result.current.stage).toBe("password");
    expect(result.current.problem).toBe("offline");
    expect(result.current.busy).toBeNull();
    online.mockRestore();
  });

  describe("an answer that never comes", () => {
    const atCode = async () => {
      signUp.missingFields = [];
      const { result } = flow();
      await act(() => result.current.submitEmail("maya@example.com"));
      vi.useFakeTimers();
      return result;
    };
    const never = () => new Promise<never>(() => {});
    afterEach(() => void vi.useRealTimers());

    it("gives the form back", async () => {
      const result = await atCode();
      signUp.verifications.verifyEmailCode.mockImplementation(never);
      act(() => void result.current.submitCode("123456"));
      expect(result.current.busy).toBe("code");
      await act(() => vi.advanceTimersByTimeAsync(20_500));
      expect(result.current.busy).toBeNull();
      expect(result.current.problem).toBe("offline");
    });

    it("goes on by itself when the account was made and the connection is back", async () => {
      const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
      const result = await atCode();
      signUp.verifications.verifyEmailCode.mockImplementation(async () => {
        signUp.status = "complete";
        online.mockReturnValue(false);
        return ok;
      });
      signUp.finalize.mockImplementation(never);
      act(() => void result.current.submitCode("123456"));
      await act(() => vi.advanceTimersByTimeAsync(5_000));
      expect(result.current.problem).toBe("offline");
      expect(load).not.toHaveBeenCalled();
      online.mockReturnValue(true);
      act(() => void window.dispatchEvent(new Event("online")));
      expect(load).toHaveBeenCalledWith("/onboarding?saved=1");
      online.mockRestore();
    });
  });

  it("a code that was right, and only its answer lost, lets them in on the next press", async () => {
    signUp.missingFields = [];
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    signUp.verifications.verifyEmailCode.mockRejectedValue(new TypeError("Failed to fetch"));
    await act(() => result.current.submitCode("123456"));
    expect(result.current.problem).toBe("offline");
    clerk.client.signedInSessions = [{}];
    await act(() => result.current.submitCode("123456"));
    expect(signUp.verifications.verifyEmailCode).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith("/onboarding?saved=1");
  });

  it("names Clerk's errors as our own problems", () => {
    expect(accountProblem(refused("form_password_pwned").error)).toBe("leaked");
    expect(accountProblem(refused("too_many_requests").error)).toBe("slow");
    expect(accountProblem({ code: "form_password_pwned" })).toBe("leaked");
    expect(accountProblem({ code: "form_password_length_too_short" })).toBe("password");
    expect(accountProblem({ code: "too_many_requests" })).toBe("slow");
    expect(accountProblem({ code: "form_param_format_invalid" })).toBe("email");
    expect(accountProblem({ code: "something_new" })).toBe("other");
    expect(accountProblem(null)).toBe("other");
  });

  it("someone who signed in in another tab is let in, whichever way they press", async () => {
    signUp.create.mockResolvedValue(refused("session_exists"));
    signIn.sso.mockResolvedValue(refused("session_exists"));
    const email = flow();
    await act(() => email.result.current.submitEmail("sam@example.com"));
    expect(load).toHaveBeenCalledWith("/onboarding?saved=1");
    expect(email.result.current.problem).toBeNull();
    expect(email.result.current.busy).toBe("email");
    load.mockClear();
    const google = flow();
    await act(() => google.result.current.withProvider("google"));
    expect(load).toHaveBeenCalledWith("/onboarding?saved=1");
    expect(google.result.current.problem).toBeNull();
  });

  it("a browser that refuses cookies is told so, even one that says it takes them", async () => {
    const jar = vi.spyOn(Document.prototype, "cookie", "get").mockReturnValue("");
    const { result } = flow();
    await act(() => result.current.submitEmail("sam@example.com"));
    jar.mockRestore();
    expect(result.current.problem).toBe("cookies");
  });

  it("someone already signed in goes straight on", async () => {
    clerk.isSignedIn = true;
    const { result } = flow();
    await act(() => result.current.submitEmail("maya@example.com"));
    expect(signUp.create).not.toHaveBeenCalled();
    expect(leave).toHaveBeenCalledWith("/onboarding?saved=1");
  });
});
