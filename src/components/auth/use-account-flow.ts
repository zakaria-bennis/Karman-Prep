"use client";

// Making an account, or signing in to one, from inside a form of ours instead of on the sign-in pages
// (founder, 2026-12-21: the plan-finder's last step must not send a student away to sign up). The
// sign-in pages show Clerk's own form (CabinStage.tsx); this drives Clerk directly, so the form that
// uses it keeps its own look. It offers what those pages offer: Google, Microsoft, and an email
// address with a password and an emailed code.
//
// - An email that already has an account signs in right here, with an emailed code.
// - A new email is asked for a password only when Clerk requires one (it does today), then the code.
// - Google and Microsoft leave for the provider and come back to `callback`, a page that finishes the
//   sign-in with use-sso-return.ts (app/onboarding/sso-callback).
// - Once signed in, the browser loads `after` afresh, so the server sees the new account.
//
// It holds no words: a problem is named by a key, and the form says it in its own voice.
import { useCallback, useEffect, useRef, useState } from "react";
import { useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import { keptForm } from "@/components/site/live/kept";
import { cookiesKept } from "@/lib/auth/cookies";
import { inLineNow } from "@/lib/auth/in-line";
import { passwordMeetsRules } from "./password-rules";

export type AccountProvider = "google" | "microsoft";
/** start: the ways in. password: a new account picks one. code: the emailed code. */
export type AccountStage = "start" | "password" | "code";
export type AccountProblem =
  | "email"
  | "noEmail"
  | "code"
  | "short"
  | "gone"
  | "cookies"
  | "expired"
  | "tries"
  | "password"
  | "leaked"
  | "slow"
  | "offline"
  | "provider"
  | "preview"
  | "other";
/** What is being waited on, so the right button shows it. */
export type AccountBusy = AccountProvider | "email" | "password" | "code" | "again" | null;

export interface AccountFlow {
  stage: AccountStage;
  /** The email has an account already: the code signs them in. */
  returning: boolean;
  email: string;
  busy: AccountBusy;
  problem: AccountProblem | null;
  /** A fresh code was just sent. */
  sentAgain: boolean;
  withProvider: (provider: AccountProvider) => Promise<void>;
  submitEmail: (email: string) => Promise<void>;
  submitPassword: (password: string) => Promise<void>;
  submitCode: (code: string) => Promise<void>;
  sendAgain: () => Promise<void>;
  /** Back to the ways in, to use another email. */
  startOver: () => void;
  /** What was wrong has been put right. */
  clearProblem: () => void;
}

/** The code being waited for, and the email it went to. */
export const codeWait = keptForm<{ email: string; returning: boolean }>("karman:code");

const DEV = process.env.NODE_ENV !== "production";
/** How long a press waits for Clerk's script. On the dev server the live keys never load it (they
 *  only work on karmanprep.com), so there the wait is short and a stand-in walks the steps. */
const LOAD_WAIT_MS = DEV ? 1500 : 8000;
/** How long a press waits for its answer. With no connection it passes five times as fast, and waiting in line for a
 *  busy sign-in service (lib/auth/in-line.ts) does not count. */
const PATIENCE_MS = 20_000;
const LOOK_MS = 500;
/** How long Google's or Microsoft's page may take to open. */
const LEAVE_MS = 15_000;
/** How long a fresh attempt may take to be handed out, after one was let go. */
const FRESH_MS = 2_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Clerk's own code for what went wrong. An answer from its server carries the code in a list
 *  (`errors`), under one general code that is the same for every refusal ("api_response_error"). */
function clerkCode(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const { code, errors } = error as { code?: unknown; errors?: { code?: unknown }[] };
  return String((Array.isArray(errors) ? errors[0]?.code : undefined) ?? code ?? "");
}
const HAS_ACCOUNT = "form_identifier_exists";
/** Signed in already, in another tab of this browser. */
const SIGNED_IN = "session_exists";

/** Clerk's error code, said as one of our problems. */
export function accountProblem(error: unknown): AccountProblem {
  const code = clerkCode(error);
  if (code === "form_code_incorrect") return "code";
  if (code === "verification_expired") return "expired";
  if (code === "verification_failed" || code === "too_many_attempts") return "tries";
  if (code === "too_many_requests" || code === "user_locked") return "slow";
  if (code === "form_password_pwned") return "leaked";
  if (code.startsWith("form_password")) return "password";
  if (code === "form_param_format_invalid" || code === "form_identifier_invalid") return "email";
  if (code === "resource_not_found") return "gone";
  if (code === "network_error" || code === "clerk_offline" || error instanceof TypeError)
    return "offline";
  return "other";
}

/** What `work` answers, or "lost" when none came: a connection that drops while Clerk is asked leaves it waiting for
 *  good, and the form stood at "One moment" until a reload. */
async function orLost<T>(work: Promise<T>): Promise<T | "lost"> {
  let over = false;
  const late = (async () => {
    for (let waited = 0; waited < PATIENCE_MS && !over; ) {
      await new Promise((r) => setTimeout(r, LOOK_MS));
      if (!inLineNow()) waited += navigator.onLine ? LOOK_MS : 5 * LOOK_MS;
    }
    return "lost" as const;
  })();
  try {
    return await Promise.race([work, late]);
  } finally {
    over = true;
  }
}

/** A full page load, so the server reads the new session with the request. */
const fullLoad = (url: string) => {
  window.location.href = url;
};

export function useAccountFlow({
  after,
  callback,
  leave = fullLoad,
  load = fullLoad,
}: {
  /** How the browser goes to another page (a test passes its own). */
  leave?: (url: string) => void;
  /** The same, when the way in was cut off and only the server knows who is signed in: always a page load. */
  load?: (url: string) => void;
  /** The path to load once signed in. */
  after: string;
  /** The page Google and Microsoft come back to. */
  callback: string;
}): AccountFlow {
  const clerk = useClerk();
  const { signIn } = useSignIn();
  const latest = useRef(signIn);
  latest.current = signIn;
  const { signUp } = useSignUp();
  const [stage, setStage] = useState<AccountStage>("start");
  const [returning, setReturning] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<AccountBusy>(null);
  const [problem, setProblem] = useState<AccountProblem | null>(null);
  const [sentAgain, setSentAgain] = useState(false);
  // a second press while the first is still being answered does nothing
  const working = useRef(false);
  /** A code was sent off and no answer came back. */
  const unanswered = useRef(false);
  /** The page is being loaded for someone who turned out to be signed in: the button stays busy until it has. */
  const entering = useRef(false);

  /** Says what went wrong. An attempt that is gone (the same email was started again in another tab) starts over
   *  from the email, which is still in its field. */
  const fail = useCallback(
    (error: unknown) => {
      if (clerkCode(error) === SIGNED_IN) {
        entering.current = true;
        return load(after);
      }
      const what = accountProblem(error);
      if (what === "offline") unanswered.current = true;
      if (what === "gone") {
        setStage("start");
        setReturning(false);
      }
      setProblem(what);
    },
    [load, after]
  );

  /** Runs one press: one at a time, and whatever goes wrong is said, never thrown at the page.
   *  `work` answers "done" when the browser is leaving, so the button stays busy until it has. */
  const press = useCallback(
    async (what: Exclude<AccountBusy, null>, work: (loaded: boolean) => Promise<"done" | void>) => {
      if (working.current) return;
      working.current = true;
      setBusy(what);
      setProblem(null);
      setSentAgain(false);
      let leaving = false;
      try {
        const until = Date.now() + LOAD_WAIT_MS;
        while (!clerk.loaded && Date.now() < until) await new Promise((r) => setTimeout(r, 150));
        // with no connection Clerk answers as if all went well, and a code never sent would be asked for
        if (!cookiesKept()) setProblem("cookies");
        else if (!navigator.onLine || (!clerk.loaded && !DEV)) setProblem("offline");
        else {
          const answer = await orLost(work(clerk.loaded));
          leaving = answer === "done";
          if (answer === "lost") {
            const signedIn = signIn?.status === "complete" || signUp?.status === "complete";
            leaving = signedIn && navigator.onLine;
            // the account is there and only the way in was cut off: the page is loaded once it can be
            if (leaving) load(after);
            else setProblem("offline");
            unanswered.current = what === "code";
            if (signedIn && !leaving) addEventListener("online", () => load(after), { once: true });
          }
        }
      } catch (error) {
        fail(error);
      }
      if (leaving || entering.current) return;
      working.current = false;
      setBusy(null);
    },
    [clerk, fail, signIn, signUp, load, after]
  );

  /** Clerk answers a request the connection dropped under as if it had gone well. */
  const dropped = useCallback(() => {
    if (!navigator.onLine) setProblem("offline");
    return !navigator.onLine;
  }, []);

  /** Signed in: the page is loaded afresh at `after`, with the session in the request. */
  const enter = useCallback(
    async (attempt: typeof signIn | typeof signUp): Promise<"done" | void> => {
      const { error } = await attempt.finalize({
        navigate: ({ decorateUrl }) => {
          leave(decorateUrl(after));
        },
      });
      if (error) return void fail(error);
      codeWait.forget();
      return "done";
    },
    [after, leave, fail]
  );

  /** The email has an account: a code is sent to sign them in, on the same step. */
  const signInByCode = useCallback(
    async (address: string) => {
      const { error } = await signIn.emailCode.sendCode({ emailAddress: address });
      if (error) return void fail(error);
      if (dropped()) return;
      setReturning(true);
      setStage("code");
      return true;
    },
    [signIn, fail, dropped]
  );

  /** The sign-up was refused, or ended without an account: the same email's account was finished on another device in
   *  the meantime, and no code can ever end this one. A sign-in code is sent; with no such account it was our fault. */
  const madeElsewhere = useCallback(
    async (error?: unknown) => {
      if (clerkCode(error) === HAS_ACCOUNT) {
        if (await signInByCode(email)) setSentAgain(true);
        return;
      }
      const what = error ? accountProblem(error) : "other";
      if (what !== "other" || clerkCode(error) === SIGNED_IN) return void fail(error);
      const sent = await signIn.emailCode.sendCode({ emailAddress: email });
      if (sent.error) return void setProblem("other");
      if (dropped()) return;
      setReturning(true);
      setSentAgain(true);
    },
    [signIn, signInByCode, fail, dropped, email]
  );

  const withProvider = useCallback(
    (provider: AccountProvider) =>
      press(provider, async (loaded) => {
        if (!loaded) return void setProblem("preview");
        // the last way in, canceled at Google or Microsoft, is still held: Clerk would carry on with that one, which
        // opens nothing and says nothing
        await signIn.reset();
        // letting it go makes a new one, which this hook is handed a moment later: the one above is the old one still
        for (let waited = 0; latest.current.id && waited < FRESH_MS; waited += 20)
          await new Promise((r) => setTimeout(r, 20));
        // one call for both: with no account yet, the return page turns the sign-in into a sign-up
        const { error } = await latest.current.sso({
          strategy: `oauth_${provider}`,
          redirectUrl: after,
          redirectCallbackUrl: callback,
        });
        if (clerkCode(error) === SIGNED_IN) return void fail(error);
        if (error) return void setProblem("provider");
        // the browser is on its way out. Should it stay after all, the form is not left waiting for good
        const stays = setTimeout(() => {
          working.current = false;
          setBusy(null);
          setProblem("provider");
        }, LEAVE_MS);
        addEventListener("pagehide", () => clearTimeout(stays), { once: true });
        return "done";
      }),
    [press, fail, signIn, after, callback]
  );

  const submitEmail = useCallback(
    (typed: string) =>
      press("email", async (loaded) => {
        const address = typed.trim();
        if (!address) return void setProblem("noEmail");
        if (!EMAIL.test(address)) return void setProblem("email");
        setEmail(address);
        if (!loaded) {
          // the dev stand-in: an address with "back" in it plays an account that already exists
          setReturning(address.includes("back"));
          return setStage(address.includes("back") ? "code" : "password");
        }
        // someone signed in already (another tab): nothing to make
        if (clerk.isSignedIn) {
          leave(after);
          return "done";
        }
        const { error } = await signUp.create({ emailAddress: address });
        if (clerkCode(error) === HAS_ACCOUNT) return void (await signInByCode(address));
        if (error) return void fail(error);
        if (dropped()) return;
        if (signUp.missingFields.includes("password")) {
          setReturning(false);
          return setStage("password");
        }
        const sent = await signUp.verifications.sendEmailCode();
        if (sent.error) return void fail(sent.error);
        if (dropped()) return;
        setReturning(false);
        setStage("code");
      }),
    [press, fail, dropped, clerk, signUp, signInByCode, after, leave]
  );

  const submitPassword = useCallback(
    (password: string) =>
      press("password", async (loaded) => {
        if (!passwordMeetsRules(password)) return void setProblem("password");
        if (!loaded) return setStage("code");
        const { error } = await signUp.password({ emailAddress: email, password });
        // the account was made elsewhere in the meantime
        if (clerkCode(error) === HAS_ACCOUNT) return void (await signInByCode(email));
        if (error) return void fail(error);
        const sent = await signUp.verifications.sendEmailCode();
        if (sent.error) return void fail(sent.error);
        if (dropped()) return;
        setStage("code");
      }),
    [press, fail, dropped, signUp, signInByCode, email]
  );

  const submitCode = useCallback(
    (typed: string) =>
      press("code", async (loaded) => {
        // the last try's answer never came: the code may have been right, and works only once
        if (unanswered.current) {
          await clerk.client?.reload();
          if (dropped()) return;
          unanswered.current = false;
          if (clerk.client?.signedInSessions.length) {
            load(after);
            return "done";
          }
        }
        const code = typed.replace(/\D/g, "");
        if (code.length < 6) return void setProblem("short");
        // the dev stand-in makes no account: any code but 424242 plays a wrong one
        if (!loaded) return void setProblem(code === "424242" ? "preview" : "code");
        if (returning) {
          const { error } = await signIn.emailCode.verifyCode({ code });
          if (error) return void fail(error);
          if (signIn.status === "complete") return enter(signIn);
          if (dropped()) return void (unanswered.current = true);
          // a step this form does not have (a second factor): the sign-in page finishes it
          leave(`/auth/sign-in?redirect_url=${encodeURIComponent(after)}`);
          return "done";
        }
        const { error } = await signUp.verifications.verifyEmailCode({ code });
        if (error) return madeElsewhere(error);
        if (signUp.status === "complete") return enter(signUp);
        if (dropped()) return void (unanswered.current = true);
        return madeElsewhere();
      }),
    [
      press,
      fail,
      madeElsewhere,
      dropped,
      clerk,
      signIn,
      signUp,
      returning,
      enter,
      after,
      leave,
      load,
    ]
  );

  const sendAgain = useCallback(
    () =>
      press("again", async (loaded) => {
        if (loaded) {
          const { error } = returning
            ? await signIn.emailCode.sendCode({ emailAddress: email })
            : await signUp.verifications.sendEmailCode();
          if (error) return returning ? void fail(error) : madeElsewhere(error);
          if (dropped()) return;
        }
        setSentAgain(true);
      }),
    [press, fail, madeElsewhere, dropped, signIn, signUp, returning, email]
  );

  // waiting for the code is kept in this tab: a phone often loads the page again after a look at the mail
  const resumed = useRef(false);
  useEffect(() => {
    if (stage === "code") codeWait.keep({ email, returning });
    else if (resumed.current) codeWait.forget();
  }, [stage, email, returning]);
  const loaded = clerk.loaded;
  useEffect(() => {
    if (resumed.current || !loaded) return;
    resumed.current = true;
    const was = codeWait.read();
    if (!was.email || stage !== "start") return;
    setEmail(was.email);
    // Clerk still waits for that code: for a new account, or to sign in
    const waiting = was.returning
      ? signIn.status === "needs_first_factor"
      : signUp.status === "missing_requirements" && signUp.emailAddress === was.email;
    if (!waiting) return codeWait.forget();
    setReturning(!!was.returning);
    setStage("code");
  }, [loaded, stage, signIn, signUp]);

  const startOver = useCallback(() => {
    if (working.current) return;
    setStage("start");
    setReturning(false);
    setProblem(null);
    setSentAgain(false);
  }, []);

  const clearProblem = useCallback(() => setProblem(null), []);

  return {
    clearProblem,
    stage,
    returning,
    email,
    busy,
    problem,
    sentAgain,
    withProvider,
    submitEmail,
    submitPassword,
    submitCode,
    sendAgain,
    startOver,
  };
}
