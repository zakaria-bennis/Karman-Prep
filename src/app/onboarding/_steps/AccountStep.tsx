"use client";

// The plan-finder's account step (founder, 2026-12-21): a signed-out student who taps "Find my
// score" makes the account right here, in the flow's own frame, with the fox still talking, and is
// never sent away to the sign-up page. The same ways in as that page: Google, Microsoft, or an email
// with a password and an emailed code. An email that already has an account signs in here too.
// Clerk does the work (components/auth/use-account-flow.ts); every word is in shared.ts. Styles:
// ../account.css.
import { useEffect, useRef, useState } from "react";
import { AgreeLine } from "@/components/auth/AgreeLine";
import { InLine } from "@/components/auth/InLine";
import { LAST_USED, useLastWay } from "@/components/auth/last-way";
import "@/components/auth/last-used.css";
import { PASSWORD_RULES } from "@/components/auth/password-rules";
import { PROVIDER_LOGO } from "@/components/auth/provider-logos";
import { codeWait, useAccountFlow } from "@/components/auth/use-account-flow";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { Guide } from "./Guide";
import { Progress } from "./Parts";
import { ACCOUNT_CALLBACK, ACCOUNT_SAVED, FINDER } from "./shared";

const W = FINDER.account;
const DOUBLE_TAP_MS = 600;

export function AccountStep({
  forPlan,
  total,
  onBack,
  onSigned,
}: {
  /** The tap was headed to a plan, not the level check: the words say "plan". */
  forPlan: boolean;
  /** How many questions the flow asked, for the progress bars (all of them answered by now). */
  total: number;
  /** Back to the screen the tap came from. */
  onBack: () => void;
  /** Signed in: goes on in place, with no page loaded in between. */
  onSigned?: () => void;
}) {
  const flow = useAccountFlow({
    after: ACCOUNT_SAVED,
    callback: ACCOUNT_CALLBACK,
    // any other address (Safari's longer session needs a trip through Clerk) is still loaded
    leave: (url) => {
      if (onSigned && url === ACCOUNT_SAVED) onSigned();
      else window.location.href = url;
    },
  });
  const { stage, busy, problem } = flow;
  const last = useLastWay();
  const badge = <span className="last-used">{LAST_USED}</span>;
  const [email, setEmail] = useState(() => codeWait.read().email ?? "");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [code, setCode] = useState("");
  const card = useRef<HTMLDivElement>(null);
  const arrived = useRef(false);
  const opened = useRef(0);
  useEffect(() => void (opened.current = Date.now()), []);

  // a new stage opens with the cursor in its field. Not on arrival: on a phone the keyboard would
  // cover Google and Microsoft before they were seen
  useEffect(() => {
    const el = card.current;
    if (arrived.current) el?.querySelector<HTMLInputElement>(".rs-pill input")?.focus();
    // the button that opened it is gone: the keyboard and a screen reader go to its title
    else el?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    arrived.current = true;
  }, [stage]);

  // a field to put right has the cursor
  useEffect(() => {
    if (problem === "email" || problem === "noEmail" || problem === "code" || problem === "short")
      card.current?.querySelector<HTMLInputElement>(".rs-pill input")?.focus();
  }, [problem]);

  // asking for a new code switched its button off, and the cursor went nowhere: the code is typed next
  useEffect(() => {
    if (!flow.sentAgain) return;
    setCode("");
    card.current?.querySelector<HTMLInputElement>(".rs-pill input")?.focus();
  }, [flow.sentAgain]);

  const say =
    stage === "code"
      ? `${flow.returning ? W.code.sayBack : W.code.say} ${flow.email}.`
      : stage === "password"
        ? W.password.say
        : forPlan
          ? W.planSay
          : W.say;
  const trouble = problem ? (
    <p className="rs-msg" id="ob-acct-msg" role="alert">
      {W.problems[problem]}
    </p>
  ) : null;
  const go = (label: string, mine: typeof busy) => (
    <button
      type="submit"
      className="btn"
      disabled={busy !== null && busy !== mine}
      data-busy={busy === mine || undefined}
    >
      <span className="lb">{busy === mine ? W.busy : label}</span>
      {mine === "email" && last === "email" && busy !== mine ? badge : null}
    </button>
  );

  return (
    <>
      <Progress
        total={total}
        at={total + 1}
        canBack={busy === null}
        onBack={() => {
          if (stage === "start") return onBack();
          setCode("");
          flow.startOver();
        }}
      />
      <Guide say={say} />
      <div className="rs-start">
        <div className="ob-card rs-start ob-acct" key={stage} ref={card}>
          {stage === "start" && (
            <>
              <h1 tabIndex={-1}>{forPlan ? W.planTitle : W.title}</h1>
              <div className="ob-opts ob-sso">
                {(last === "microsoft"
                  ? (["microsoft", "google"] as const)
                  : (["google", "microsoft"] as const)
                ).map((p) => (
                  <button
                    type="button"
                    key={p}
                    disabled={busy !== null}
                    data-busy={busy === p || undefined}
                    onClick={() => void flow.withProvider(p)}
                  >
                    {PROVIDER_LOGO[p === "google" ? "Google" : "Microsoft"]}
                    {busy === p ? W.busy : W[p]}
                    {last === p && busy !== p ? badge : null}
                  </button>
                ))}
              </div>
              <p className="ob-or">{W.or}</p>
              <form
                className="rs-start"
                {...NEEDS_CODE}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  // the second tap of a double tap on the button that opened this step: nobody has typed yet
                  if (!email && Date.now() - opened.current < DOUBLE_TAP_MS) return;
                  void flow.submitEmail(email);
                }}
              >
                <div className="rs-field">
                  <label
                    className="rs-pill"
                    data-filled={email ? true : undefined}
                    data-bad={problem === "email" || problem === "noEmail" ? true : undefined}
                  >
                    <span>{W.email}</span>
                    <input
                      type="email"
                      name="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={email}
                      aria-invalid={problem === "email" || problem === "noEmail" || undefined}
                      aria-describedby={problem ? "ob-acct-msg" : undefined}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (problem === "noEmail" && e.target.value.trim()) flow.clearProblem();
                      }}
                    />
                  </label>
                  {trouble}
                </div>
                {/* where Clerk draws its bot check, should it ever be switched on */}
                <div id="clerk-captcha" />
                {go(W.emailGo, "email")}
              </form>
              <AgreeLine className="ob-agree" />
            </>
          )}
          {stage === "password" && (
            <form
              className="rs-start"
              {...NEEDS_CODE}
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void flow.submitPassword(password);
              }}
            >
              <h1>{W.password.title}</h1>
              {/* so a password manager files the password under this email */}
              <input type="email" autoComplete="username" value={flow.email} readOnly hidden />
              <div className="rs-field ob-pw">
                <label
                  className="rs-pill"
                  data-filled={password ? true : undefined}
                  data-bad={problem === "password" || problem === "leaked" ? true : undefined}
                >
                  <span>{W.password.field}</span>
                  <input
                    type={shown ? "text" : "password"}
                    name="password"
                    autoComplete="new-password"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={password}
                    aria-describedby="ob-acct-rules"
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="ob-quiet"
                  aria-pressed={shown}
                  onClick={() => setShown((s) => !s)}
                >
                  {shown ? W.password.hide : W.password.show}
                </button>
              </div>
              <ul className="ob-rules" id="ob-acct-rules">
                {PASSWORD_RULES.map(([name, ok]) => {
                  const met = ok(password);
                  return (
                    <li
                      key={name}
                      data-ok={met ? "" : undefined}
                      aria-label={`${name}, ${met ? W.password.met : W.password.unmet}`}
                    >
                      {name}
                    </li>
                  );
                })}
              </ul>
              {trouble}
              <div id="clerk-captcha" />
              {go(W.password.go, "password")}
            </form>
          )}
          {stage === "code" && (
            <form
              className="rs-start"
              {...NEEDS_CODE}
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void flow.submitCode(code);
              }}
            >
              <h1>{W.code.title}</h1>
              <div className="rs-field">
                <label
                  className="rs-pill ob-code"
                  data-filled={code ? true : undefined}
                  data-bad={problem === "code" || problem === "short" ? true : undefined}
                >
                  <span>{W.code.field}</span>
                  <input
                    type="text"
                    name="code"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    aria-invalid={problem === "code" || problem === "short" || undefined}
                    aria-describedby={problem ? "ob-acct-msg" : undefined}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setCode(digits);
                      // the sixth digit is the answer: no second tap (founder, 2026-11-25)
                      if (digits.length === 6 && digits !== code) void flow.submitCode(digits);
                    }}
                  />
                </label>
                {trouble}
                {flow.sentAgain ? (
                  <p className="rs-why" role="status">
                    {W.code.sentAgain}
                  </p>
                ) : null}
              </div>
              {go(W.code.go, "code")}
              <p className="ob-ways">
                <button
                  type="button"
                  className="ob-quiet"
                  disabled={busy !== null}
                  onClick={() => {
                    setCode("");
                    void flow.sendAgain();
                  }}
                >
                  {busy === "again" ? W.busy : W.code.again}
                </button>
                <button
                  type="button"
                  className="ob-quiet"
                  disabled={busy !== null}
                  onClick={() => {
                    setCode("");
                    flow.startOver();
                  }}
                >
                  {W.code.change}
                </button>
              </p>
            </form>
          )}
        </div>
        <InLine className="ob-in-line" />
      </div>
    </>
  );
}
