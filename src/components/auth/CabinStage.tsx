"use client";

// The words and the form of the sign-in pages: a greeting that types itself in, and Clerk's own form restyled as
// frosted pills (cabin.css, by Clerk's class names). Behind them the site's valley comes down to our cabin
// (SiteValley, `visit`). Clerk does all the signing in, so every later step (the emailed code, a password, errors) is
// Clerk's too.
// The ways in are whichever are switched on in Clerk. When Google or Microsoft is on, they show as pills, Google
// first, and email folds behind a third pill, "Continue with email". When neither is on, the email field
// simply shows.
// On this computer Clerk's form cannot draw (the live keys only work on karmanprep.com), so on the dev server
// a stand-in with the same parts and the same class names takes its place. It signs nobody in.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cookiesKept } from "@/lib/auth/cookies";
import { useCabinFocus } from "./use-cabin-focus";
import { useCutOff } from "./use-cut-off";
import { useLoopBreaker } from "./use-loop-breaker";
import type { CountryCode } from "libphonenumber-js";
import { useServerPass } from "@/components/portal-kit/KeptModeScript";
import { orb } from "@/components/site/live/kit";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { SignIn, SignUp } from "@clerk/nextjs";
import { InLine } from "./InLine";
import { AgreeLine } from "./AgreeLine";
import { LAST_USED, useLastWay, type LastWay } from "./last-way";
import "./last-used.css";
import PasswordHelp from "./PasswordHelp";
import { PROVIDER_LOGO } from "./provider-logos";

const DEV = process.env.NODE_ENV !== "production";

/** How long a folded-away email form keeps what was typed. */
const KEEP_TYPED_MS = 30 * 60 * 1000;
/** Clerk's form has this long to appear before the page says that something is wrong. */
const LATE_MS = 10_000;
/** A second tap this soon after the first belongs to the same press. */
const DOUBLE_TAP_MS = 600;

/** Clerk works out its own colours from these, so the steps this file does not restyle still read well on
 *  the scene. Everything on the first step is then set in cabin.css. */
const APPEARANCE = {
  layout: {
    logoPlacement: "none" as const,
    socialButtonsVariant: "blockButton" as const,
    socialButtonsPlacement: "top" as const,
  },
  variables: {
    colorPrimary: "#fab444",
    colorTextOnPrimaryBackground: "#241a10",
    colorBackground: "transparent",
    colorText: "#ffffff",
    colorTextSecondary: "#ffffff",
    colorInputBackground: "#fff6e8",
    colorInputText: "#2a1c16",
    colorDanger: "#ffb4ab",
    borderRadius: "1.5rem",
    fontFamily: "var(--font-hanken), system-ui, sans-serif",
    fontSize: "1rem",
  },
};

const MAIL = (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="5.500" width="18" height="13" rx="3.500" />
    <path d="M4.500 8l7.500 5.500L19.500 8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** The accounts a visitor can come in with, as Clerk draws them: the ones switched on in Clerk today. */
const ACCOUNTS = ["Microsoft", "Google"] as const;
type Account = (typeof ACCOUNTS)[number];

/** The account pills and the line under them, built from Clerk's own class names. */
function Accounts({
  early,
  pressed,
  last,
  onPress,
}: {
  /** They stand in for Clerk's own, which are on their way. */
  early?: boolean;
  pressed?: Account | null;
  /** The one used last time: first in the list and with its badge, as Clerk's own form has it. */
  last?: LastWay | null;
  onPress?: (k: Account) => void;
}) {
  return (
    <>
      <div className="cl-socialButtons">
        {ACCOUNTS.map((k) => (
          <button
            type="button"
            key={k}
            style={last === k.toLowerCase() ? { order: -9 } : undefined}
            className={`cl-socialButtonsBlockButton cl-socialButtonsBlockButton__${k.toLowerCase()}`}
            data-early={early || undefined}
            aria-busy={pressed === k || undefined}
            onClick={() => onPress?.(k)}
          >
            <span>
              {pressed === k ? (
                <span className="cl-spinner" />
              ) : (
                <span className="cl-socialButtonsProviderIcon">{PROVIDER_LOGO[k]}</span>
              )}
            </span>
            <span className="cl-socialButtonsBlockButtonText">Continue with {k}</span>
            {last === k.toLowerCase() ? <span className="last-used">{LAST_USED}</span> : null}
          </button>
        ))}
      </div>
      <div className="cl-dividerRow">
        <div className="cl-dividerLine" />
        <p className="cl-dividerText">or</p>
        <div className="cl-dividerLine" />
      </div>
    </>
  );
}

/** Dev server only: Clerk's first step as it looks with Google and Microsoft switched on, built from Clerk's own
 *  class names, for judging the design. */
function StandIn({ mode, last }: { mode: "sign-in" | "sign-up"; last: LastWay | null }) {
  const step = mode === "sign-in" ? "cl-signIn-start" : "cl-signUp-start";
  return (
    <div className="cl-rootBox">
      <div className={`cl-cardBox ${step}`}>
        <div className={`cl-card ${step}`}>
          <div className="cl-main">
            <Accounts last={last} />
            <form {...NEEDS_CODE} className="cl-form" onSubmit={(e) => e.preventDefault()}>
              <div className="cl-formField">
                <label className="cl-formFieldLabel" htmlFor="standin-email">
                  Email address
                </label>
                <input
                  id="standin-email"
                  className="cl-formFieldInput"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="Email address"
                />
              </div>
              {mode === "sign-up" ? (
                <div className="cl-formField cl-formField__password">
                  <label className="cl-formFieldLabel" htmlFor="standin-password">
                    Password
                  </label>
                  <div className="cl-formFieldInputGroup" style={{ position: "relative" }}>
                    <input
                      id="standin-password"
                      className="cl-formFieldInput"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Password"
                    />
                    <button
                      type="button"
                      className="cl-formFieldInputShowPasswordButton"
                      style={{
                        position: "absolute",
                        right: 14,
                        top: 0,
                        height: "100%",
                        background: "none",
                      }}
                    >
                      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                        <path
                          d="M1.500 8s2.500-4.500 6.500-4.500S14.500 8 14.500 8 12 12.500 8 12.500 1.500 8 1.500 8z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.400"
                        />
                        <circle cx="8" cy="8" r="2" fill="currentColor" />
                      </svg>
                    </button>
                  </div>
                </div>
              ) : null}
              <button type="submit" className="cl-formButtonPrimary">
                Continue
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

/** One greeting, picked at random on each visit, typed in a letter at a time. */
function Typed({ pool }: { pool: readonly string[] }) {
  const [text, setText] = useState("");
  const [full, setFull] = useState("");

  useEffect(() => {
    const line = pool[Math.floor(Math.random() * pool.length)];
    setFull(line);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText(line);
      return;
    }
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      i += 1;
      setText(line.slice(0, i));
      if (i >= line.length) return;
      const ch = line[i - 1];
      // a breath after a full stop, a shorter one after a comma; quick, so nobody waits on it
      // (founder, 2026-11-18)
      timer = setTimeout(step, ch === "." ? 90 : ch === "," ? 50 : 10 + Math.random() * 10);
    };
    timer = setTimeout(step, 60);
    return () => clearTimeout(timer);
  }, [pool]);

  return (
    <h1 className="cb-hello" aria-label={full || pool[0]}>
      {/* one inline run, so the caret stays at the end of the last word */}
      <span className="cb-line" aria-hidden="true">
        {text}
        <i
          className="cb-caret"
          data-idle={text ? undefined : ""}
          data-done={text === full && full ? "" : undefined}
        />
        <span className="cb-rest">{full.slice(text.length)}</span>
      </span>
    </h1>
  );
}

/** "You're offline" stands beside the logo on a phone, clear of the greeting (shared/ConnectionNotice.tsx). */
const BESIDE_LOGO = `@media (max-width:699px),(max-height:500px){body .kp-conn.kp-conn{top:calc(env(safe-area-inset-top, 0px) + 24px);left:auto;right:16px;transform:none}}`;

export default function CabinStage({
  mode,
  greetings,
  next,
  others,
}: {
  mode: "sign-in" | "sign-up";
  greetings: readonly string[];
  /** Where the visitor was going when they were sent here. */
  next?: string;
  /** The line for a tutor and a school (OtherWays.tsx): on the first step, for a visitor who came on their own. */
  others?: ReactNode;
}) {
  useLoopBreaker(next);
  const last = useLastWay();
  /** The visitor chose email, so Clerk's email field is unfolded. */
  const [email, setEmail] = useState(false);
  /** The email pill was pressed a moment ago. The fields open in its place and push the line under it up to where
   *  the finger is, so a double tap used to land on "Get started" and leave the page. */
  const pressed = useRef(0);
  /** Dev server only: Clerk's form has not appeared, so the stand-in shows. */
  const [standIn, setStandIn] = useState(false);
  /** Clerk's form has not come: no connection, or something blocks it. */
  const [late, setLate] = useState(false);
  /** Said before anything is typed: without cookies Clerk only answers "No sign in attempt was found." */
  const [noCookies, setNoCookies] = useState(false);
  useEffect(() => setNoCookies(!cookiesKept()), []);
  /** Why Clerk refused the password, until it is changed. */
  const [refused, setRefused] = useState("");
  const form = useRef<HTMLDivElement>(null);
  const cut = useCutOff(form);
  const alert = useCabinFocus(form);
  const up = mode === "sign-up";
  /** An account pressed before Clerk's own buttons were there. */
  const [early, setEarly] = useState<Account | null>(null);

  /** The server's drawing, and React's first one over it in the browser: the two must be the same. */
  const serverPass = useServerPass();

  const path = usePathname() ?? "";
  // The ways in are there from the first paint, in their places: Clerk's script takes a second or so, and the
  // greeting used to jump up when its buttons came (2026-12-28). Only on the first step.
  const soon =
    path.replace(/\/$/, "") === `/auth/${mode}` ? (
      <div className={`cl-rootBox ${up ? "cl-signUp-start" : "cl-signIn-start"}`}>
        <div className="cl-main">
          <Accounts early pressed={early} last={last} onPress={setEarly} />
        </div>
      </div>
    ) : undefined;

  // pressed early: the same button of Clerk's is pressed the moment it is there
  useEffect(() => {
    const root = form.current;
    if (!root || !early) return;
    const press = () => {
      const real = root.querySelector<HTMLButtonElement>(
        `button[class*="__${early.toLowerCase()}"]:not([data-early])`
      );
      if (!real) return;
      watch.disconnect();
      setEarly(null);
      real.click();
    };
    const watch = new MutationObserver(press);
    watch.observe(root, { childList: true, subtree: true });
    press();
    return () => watch.disconnect();
  }, [early]);

  // While Clerk works (a button was pressed and it is waiting on the network), it draws its own spinner in
  // the button. The site's loader is the orb (live/kit.ts), so the orb is drawn there instead; the button
  // itself is held by cabin-fields.css so it cannot be pressed twice.
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    const stops = new Map<Element, () => void>();
    const sync = () => {
      for (const spinner of root.querySelectorAll(".cl-spinner")) {
        const home = spinner.parentElement;
        if (!home || home.querySelector(".cb-orb")) continue;
        const c = document.createElement("span");
        c.className = "cb-orb";
        home.append(c);
        stops.set(c, orb(c));
      }
      for (const [c, stop] of stops)
        if (!c.parentElement?.querySelector(".cl-spinner")) {
          stop();
          c.remove();
          stops.delete(c);
        }
    };
    const watch = new MutationObserver(sync);
    watch.observe(root, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
      for (const stop of stops.values()) stop();
    };
  }, []);

  // A phone number cannot be typed longer than its country allows (10 digits in the United States, 9 in
  // Morocco, and so on: libphonenumber's own table). The country is the one on the field's button.
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    let tooLong: ((digits: string, country: string) => boolean) | null = null;
    void import("libphonenumber-js/max").then((lib) => {
      tooLong = (digits, country) =>
        lib.validatePhoneNumberLength(digits, country as CountryCode) === "TOO_LONG";
    });
    const hold = (e: Event) => {
      const ev = e as InputEvent;
      const input = ev.target as HTMLInputElement;
      const box = input.closest?.(".cl-phoneInputBox");
      if (!box || !tooLong || !ev.data || !ev.inputType.startsWith("insert")) return;
      const country = (box.querySelector(".cl-selectButton")?.textContent ?? "")
        .trim()
        .toUpperCase();
      const from = input.selectionStart ?? input.value.length;
      const to = input.selectionEnd ?? from;
      const next = (input.value.slice(0, from) + ev.data + input.value.slice(to)).replace(
        /\D/g,
        ""
      );
      if (/^[A-Z]{2}$/.test(country) && tooLong(next, country)) e.preventDefault();
    };
    root.addEventListener("beforeinput", hold, true);
    return () => root.removeEventListener("beforeinput", hold, true);
  }, []);

  // Clerk writes a country's flag in front of the phone number a code was sent to. The line is plain text
  // in the site's type (founder, 2026-11-14), so the flag is taken out wherever Clerk draws it.
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    const flag = /[\u{1F1E6}-\u{1F1FF}]{2}\s*/gu;
    const strip = () => {
      for (const el of root.querySelectorAll(".cl-identityPreviewText")) {
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const plain = (n.nodeValue ?? "").replace(flag, "");
          if (plain !== n.nodeValue) n.nodeValue = plain;
        }
      }
    };
    strip();
    const watch = new MutationObserver(strip);
    watch.observe(root, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!DEV) return;
    const wait = setTimeout(() => setStandIn(!form.current?.querySelector(".cl-card")), 2500);
    return () => clearTimeout(wait);
  }, []);

  useEffect(() => {
    const root = form.current;
    if (!root) return;
    const here = () => !!root.querySelector(".cl-card");
    const wait = setTimeout(() => setLate(!here()), LATE_MS);
    // it may still come, on a slow connection
    const watch = new MutationObserver(() => here() && setLate(false));
    watch.observe(root, { childList: true, subtree: true });
    return () => {
      clearTimeout(wait);
      watch.disconnect();
    };
  }, []);

  // Folding the email fields away keeps what was typed, so coming back to email costs nothing. It is kept on
  // this page only, never stored, and wiped after half an hour away (founder, 2026-11-13).
  useEffect(() => {
    if (email) return;
    const wipe = setTimeout(() => {
      form.current?.querySelectorAll<HTMLInputElement>(".cl-form input").forEach((el) => {
        if (!el.value) return;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, "");
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }, KEEP_TYPED_MS);
    return () => clearTimeout(wipe);
  }, [email]);

  // Clerk says what is wrong under a field and leaves the cursor on the button. Only once it was sent: said as the
  // field is left, the cursor stays where it was going
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    const WRONG = ".cl-formFieldErrorText";
    let was = false;
    let asked = false;
    const sent = () => void (asked = true);
    root.addEventListener("submit", sent, true);
    const watch = new MutationObserver(() => {
      const wrong = root.querySelector(WRONG);
      if (!!wrong === was) return;
      was = !!wrong;
      if (asked && !document.activeElement?.matches("input"))
        wrong?.closest(".cl-formField")?.querySelector<HTMLInputElement>("input")?.focus();
    });
    watch.observe(root, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
      root.removeEventListener("submit", sent, true);
    };
  }, []);

  // "That email address is taken" is about the address that was sent: once another is being typed it leaves
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    const typed = (e: Event) => {
      const field = (e.target as HTMLElement).closest<HTMLElement>(
        ".cl-formField__emailAddress, .cl-formField__identifier"
      );
      if (field?.querySelector(".cl-formFieldErrorText")) field.dataset.typed = "";
    };
    const sent = () =>
      root.querySelectorAll<HTMLElement>("[data-typed]").forEach((el) => delete el.dataset.typed);
    root.addEventListener("input", typed);
    root.addEventListener("submit", sent, true);
    return () => {
      root.removeEventListener("input", typed);
      root.removeEventListener("submit", sent, true);
    };
  }, []);

  // a password found in a leak: Clerk says so, and a tenth of a second later takes it away for "meets all the
  // requirements". It stays until the password is changed
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    const at = ".cl-signUp-start .cl-formField__password";
    /** Why the password before this one was refused. */
    let old = "";
    const keep = new MutationObserver(() => {
      const field = root.querySelector<HTMLElement>(at);
      // Clerk ties its "meets all the requirements" to the field again: a screen reader hears why it was refused
      const input = field?.dataset.refused && field.querySelector("input");
      if (input && input.getAttribute("aria-describedby") !== "cb-refused")
        input.setAttribute("aria-describedby", "cb-refused");
      const said = field?.querySelector(".cl-formFieldErrorText")?.textContent;
      if (!said) old = "";
      // the rules' own sentence comes late, about a password already changed: the list beside it says that. And
      // what was said about the last password still stands in Clerk's field while the next is typed
      if (!field || !said || said === old || /must contain/i.test(said)) return;
      if (field.dataset.refused === said) return;
      field.dataset.refused = said;
      setRefused(said);
      requestAnimationFrame(() => field.scrollIntoView?.({ block: "nearest" }));
    });
    const typed = (e: Event) => {
      const field = (e.target as HTMLElement).closest<HTMLElement>(at);
      if (!field?.dataset.refused) return;
      old = field.dataset.refused;
      delete field.dataset.refused;
      setRefused("");
      field.querySelector("input")?.removeAttribute("aria-describedby");
    };
    keep.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ["aria-describedby"],
    });
    // sent again, and refused again for the same reason
    const again = () => void (old = "");
    root.addEventListener("input", typed);
    root.addEventListener("submit", again, true);
    return () => {
      keep.disconnect();
      root.removeEventListener("input", typed);
      root.removeEventListener("submit", again, true);
    };
  }, []);

  // once the email field is unfolded, the cursor goes straight into it; folded away again, the focus goes
  // to the pill that opened it, since the Back button just pressed is gone
  const unfolded = useRef(false);
  useEffect(() => {
    if (email) form.current?.querySelector<HTMLInputElement>(".cl-formFieldInput")?.focus();
    else if (unfolded.current)
      form.current?.querySelector<HTMLButtonElement>(".cb-email-pill")?.focus();
    unfolded.current = email;
  }, [email]);

  return (
    <section
      className="cb"
      data-page={up ? "up" : "in"}
      data-email={email ? "" : undefined}
      data-step={path.includes("/continue") ? "continue" : undefined}
    >
      <style>{BESIDE_LOGO}</style>
      <div className="cb-in">
        <Typed pool={greetings} />
        <div className="cb-form" ref={form}>
          {/* Clerk's form draws a box more once Clerk is ready, and on a second visit Clerk (kept by the
              browser) can be ready before React has taken this page over. The page then differed from the
              server's and React drew all of it again (error 418, found 2026-12-30). So its form waits for
              React; the ways in stand in its place meanwhile, as they do while Clerk loads. */}
          {serverPass ? (
            soon
          ) : standIn ? (
            <StandIn mode={mode} last={last} />
          ) : up ? (
            <SignUp
              routing="path"
              path="/auth/sign-up"
              signInUrl="/auth/sign-in"
              appearance={APPEARANCE}
              fallback={soon}
            />
          ) : (
            <SignIn
              routing="path"
              path="/auth/sign-in"
              signUpUrl="/auth/sign-up"
              appearance={APPEARANCE}
              fallback={soon}
            />
          )}
          <p className="cb-sr" role="status">
            {alert}
          </p>
          <p className="cb-sr" id="cb-refused" role="alert">
            {refused}
          </p>
          <div className="cb-late" role="status">
            {cut ? (
              <>
                <p>The connection dropped while your code was being checked. Try again.</p>
                <button type="button" className="cb-again" onClick={() => location.reload()}>
                  Try again
                </button>
              </>
            ) : late || noCookies ? (
              <>
                <p>
                  {!noCookies
                    ? "This is taking longer than it should. Check your connection, then try again."
                    : "Your browser is blocking cookies, and signing in needs them. Allow them for this site, then try again."}
                </p>
                <button type="button" className="cb-again" onClick={() => location.reload()}>
                  Try again
                </button>
              </>
            ) : null}
          </div>
          <InLine className="cb-in-line" />
          <button
            type="button"
            className="cb-back"
            onClick={() => {
              if (Date.now() - pressed.current >= DOUBLE_TAP_MS) setEmail(false);
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M9.5 3.5L5 8l4.5 4.5" />
            </svg>
            Back to all sign-in options
          </button>
          <button
            type="button"
            className="cb-email-pill"
            onClick={() => {
              pressed.current = Date.now();
              setEmail(true);
            }}
          >
            {MAIL}
            Continue with email
            {last === "email" ? <span className="last-used">{LAST_USED}</span> : null}
          </button>
          {up ? <PasswordHelp within={form} /> : null}
        </div>
        <p
          className="cb-foot"
          onClick={(e) => {
            if (Date.now() - pressed.current < DOUBLE_TAP_MS) e.preventDefault();
          }}
        >
          {up ? "Already have an account?" : "New here?"}{" "}
          {/* switching keeps where the visitor was going: a paid seat's link, an invite, a plan */}
          <a
            href={`${up ? "/auth/sign-in" : "/auth/sign-up"}${
              next ? `?redirect_url=${encodeURIComponent(next)}` : ""
            }`}
          >
            {up ? "Sign in" : "Get started"}
          </a>
        </p>
        {up ? <AgreeLine className="cb-agree" /> : null}
        {soon && !next && !email ? others : null}
      </div>
    </section>
  );
}
