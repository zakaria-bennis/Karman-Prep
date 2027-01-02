"use client";

// ============================================================
// OnboardingClient: the plan-finder. Ten short questions, then the plan that fits.
//
// - It starts before any account exists: the questions come first, and the account is asked for at the
//   end, to save the plan.
// - Karman the fox guides it. It is a flight seen through a bird's eyes: the home page's valley moves on
//   with each answer.
// - One question to a screen, centred, with a segmented progress and the main button in reach of the thumb.
// - Every question is one a test prep company needs to place a student, and every answer feeds the plan
//   (lib/onboarding/recommend-plan.ts). The SAT only: Karman does not teach the PSAT.
// - Answers survive a refresh, and the trip to Google or Microsoft and back.
// - A signed-out student makes the account on a step of this flow (_steps/AccountStep.tsx), never on the
//   sign-up page (founder, 2026-12-21).
//
// A parent is not asked the questions: "I'm a parent" opens the parent portal.
// Words: _steps/shared.ts. Styles: intake.css.
// ============================================================

import {
  startTransition,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  recommendPlan,
  type Recommendation,
  type Independence,
  type LearningPace,
  type PriorPrepResult,
} from "@/lib/onboarding/recommend-plan";
import { okScore } from "@/lib/marketing/lead-rules";
import { track } from "@/lib/analytics/client";
import {
  FINDER,
  GO_NEXT,
  READY,
  NOT_SURE,
  FINDER_PARENT,
  ONBOARDING_STEPS,
  flownAt,
  gapLine,
  goalStart,
  type Role,
  type StepName,
} from "./_steps/shared";
import { ParentPicture, StudentPicture } from "@/components/site/reserve/RolePictures";
import { forgetKept, forgetOnDevice, keep, readKept, leftBehind } from "./_steps/kept";
import { codeWait } from "@/components/auth/use-account-flow";
import { takeOver } from "@/lib/onboarding/from-page";
import { keepKnown, readKnown } from "@/lib/onboarding/known";
import { arrowKeys } from "./_steps/radio-keys";
import { Guide } from "./_steps/Guide";
import { Options, Progress } from "./_steps/Parts";
import { ClassStep } from "./_steps/ClassStep";
import { NO_CLASS, type Classes } from "@/lib/study-plan/classes";
import { ScoreWheel } from "./_steps/ScoreWheel";
import { StepFrame } from "./_steps/StepFrame";
import { sayStudent } from "./_steps/say-student";
import { useBackKey } from "./_steps/use-back-key";
import { AccountStep } from "./_steps/AccountStep";
import { LEVEL_CHECK, useLevelCheckAhead } from "@/components/level-check/ahead";
import { QuestionCard } from "./_steps/QuestionCard";
import { ReadyStep } from "./_steps/ReadyStep";
import { RecommendationStep, type CallSetup } from "./_steps/RecommendationStep";
import { saveAnswersAction } from "./answers-action";
import { startParentAccountAction, startStudentAccountAction } from "./parent-action";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { daysUntil } from "@/lib/dates/test-day";

const STEPS = ONBOARDING_STEPS;
/** The fox's own moments: no question, so no segment and Back steps over them. */
const MOMENTS: StepName[] = ["hello", "gap"];
const QUESTIONS = STEPS.filter((s) => !MOMENTS.includes(s) && s !== "plan");
const pairs = <T extends string>(o: Record<T, string>) => Object.entries(o) as [T, string][];

/** The questions with one answer to tap: the tap is the answer, and the flow moves on by itself
 *  (founder, 2026-11-25: no Continue after a choice; Back is how to change one). */
const CHOICES: StepName[] = ["role", "month", "time", "study", "miss", "prior"];

/** "December 2026", "March 2027": the month and year of each coming SAT, each month once (founder,
 *  2026-11-25). Two sittings in one month keep the earlier date. */
export function monthsOf(dates: string[]): [string, string][] {
  const seen = new Set<string>();
  const first = dates.filter((iso) => {
    const month = iso.slice(0, 7);
    return seen.has(month) ? false : !!seen.add(month);
  });
  return first.slice(0, 5).map((iso) => [
    iso,
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
  ]);
}

export default function OnboardingClient({
  who = null,
  link = null,
  parentAccount = false,
  satDates,
  signedIn,
  me = null,
  saved = false,
  call,
  others,
}: {
  /** The account was made a moment ago on this flow's own account step, and the page was loaded again
   *  signed in: it says so while it goes on to where the tap was headed. */
  saved?: boolean;
  /** The free-call form's words and the account's name, for the call pop-up on the last step. */
  call: CallSetup;
  /** Whether an account is already signed in. Signed out, the plan is shown first and the account is
   *  asked for at the end. */
  signedIn: boolean;
  /** That account's id: its answers are kept on this device under it (_steps/kept.ts). */
  me?: string | null;
  /** Upcoming SAT dates (YYYY-MM-DD) from the sat_dates table. */
  satDates: string[];
  /** Who this is, when we already know (a parent account, or a link that says so): then never asked. */
  who?: Role | null;
  /** The class's or tutor's link that asked first: the answer goes back to it (lib/onboarding/link-back.ts). */
  link?: string | null;
  /** A parent's account nothing hangs on yet: "I'm the student" makes it a student's again. */
  parentAccount?: boolean;
  /** The line for a tutor and a school, under the welcome's two cards (OtherWays.tsx). */
  others?: ReactNode;
}) {
  useEffect(() => void (signedIn && track("signup")), [signedIn]);

  const [role, setRole] = useState<Role | null>(who);
  /** The new account turning into a parent's, while it does; and whether it is one. */
  const becoming = useRef<Promise<void> | null>(null);
  const isParent = useRef(parentAccount);
  /** The same, for what is kept: these answers have made the account a parent's. */
  const [given, setGiven] = useState(parentAccount);
  // known from the server, or answered before in this browser: the question is skipped
  const [sure, setSure] = useState(who !== null);
  const W = role === "parent" ? FINDER_PARENT : FINDER;
  const [satDate, setSatDate] = useState("");
  const [score, setScore] = useState("");
  const [noScore, setNoScore] = useState(false);
  const [goal, setGoal] = useState("");
  /** Questions a public page already answered (lib/onboarding/from-page.ts): stepped over on the way on. */
  const [told, setTold] = useState<StepName[]>([]);
  const [classes, setClasses] = useState<Classes>({ math: null, english: null });
  const [hours, setHours] = useState<number | null>(null);
  const [study, setStudy] = useState<Independence | null>(null);
  const [miss, setMiss] = useState<LearningPace | null>(null);
  const [prior, setPrior] = useState<PriorPrepResult | null>(null);

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [bad, setBad] = useState("");
  const [ready, setReady] = useState(false);
  /** The welcome asks who this is (founder, 2026-12-21): true once it was answered there, so Back
   *  returns to the welcome's two cards and "who is this for" is never a screen of its own. */
  const [chose, setChose] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  /** The account step is open, and this is where the tap that opened it was headed. */
  const [account, setAccount] = useState<string | null>(null);
  const [landing, setLanding] = useState(saved && signedIn);
  /** The account was just made on the way to the level check: one press starts it. */
  const [made, setMade] = useState(false);
  const [parentBusy, startParent] = useTransition();
  // a choice was just tapped and the flow is about to move on
  const [picking, setPicking] = useState(false);
  const onItsWay = useRef(0);
  /** Back was pressed before the tap had moved the flow on. */
  const undone = useRef(false);
  // an answer lights up only in the moment it is tapped: coming back to a question, nothing is
  // picked for the visitor (founder, 2026-11-25)
  const lit = picking || parentBusy;
  const since = useRef(0);
  const card = useRef<HTMLElement>(null);
  const at: StepName = STEPS[step];
  const months = useMemo(() => monthsOf(satDates), [satDates]);
  // a goal never sits below the score the student already has
  const floor = noScore || !okScore(score, 400) ? 400 : Number(score);

  // answers survive a refresh, and the trip to create an account and back (this tab only)
  useEffect(() => {
    try {
      // /onboarding?fresh=1 starts over: the kept answers are dropped (used when reviewing the flow)
      if (new URLSearchParams(window.location.search).has("fresh")) {
        forgetKept();
        sessionStorage.removeItem(READY);
      }
      if (signedIn && who !== "parent" && sessionStorage.getItem(READY)) setMade(true);
      const kept = readKept(me);
      const k = leftBehind(kept, me, parentAccount || who === "parent") ? null : kept;
      // Who this is: the account says, when there is one. Before an account exists, what this browser
      // was told. (A signed-in account never takes it from the browser: on a shared family computer
      // that would turn a student's new account into a parent's.)
      const before = who ?? (signedIn ? null : (readKnown().role ?? null));
      // "I'm a parent" was tapped in this tab before the account existed: the account that was just
      // made becomes the parent account now
      if (signedIn && who !== "parent" && k?.role === "parent")
        becoming.current = startParentAccountAction()
          .catch(() => ({ error: RESERVE.errors.server }))
          .then((r) => {
            if ("error" in r) setBad(r.error);
            else setGiven((isParent.current = true));
          });
      if (before) {
        setRole(before);
        setSure(true);
        // told only to this browser, maybe by someone else who uses it: the welcome asks with its two cards, one
        // tap as before, so the other one is always there to pick
        if (!who) setChose(true);
      }
      if (k && typeof k.step === "number") {
        if (!before) setRole(k.role);
        setSatDate(k.satDate);
        setScore(k.score);
        setNoScore(k.noScore);
        setGoal(k.goal);
        if (k.classes) setClasses(k.classes);
        setHours(k.hours);
        setStudy(k.study);
        setMiss(k.miss);
        setPrior(k.prior);
        setStep(Math.min(k.step, STEPS.length - 1));
        setTold(k.told ?? []);
        // loaded again while a code was on its way (a look at the mail): straight back to it
        if (!signedIn && codeWait.read().email) setAccount(sessionStorage.getItem(GO_NEXT));
      }
      const page = takeOver();
      if (page.score) {
        setScore(page.score);
        setNoScore(false);
      }
      if (page.goal) setGoal(page.goal);
      if (page.score || page.goal)
        setTold([page.score && "score", page.goal && "goal"].filter(Boolean) as StepName[]);
    } catch {
      // a private window may refuse storage: the plan-finder still works, it just starts fresh
    }
    setReady(true);
  }, [who, signedIn, me, parentAccount]);
  useEffect(() => {
    if (!ready) return;
    try {
      keep(me, {
        ...{ step, role, satDate, score, noScore, goal, hours, study, miss, prior },
        classes,
        told,
        parentOf: given ? me : null,
      });
    } catch {
      // see above
    }
    // what the cohort forms will not ask again (lib/onboarding/known.ts)
    keepKnown({
      role: role ?? undefined,
      satDate: satDate === NOT_SURE ? "" : satDate || undefined,
      classes: classes.math || classes.english ? classes : undefined,
      score: okScore(score, 400) ? score : undefined,
      noScore: noScore || undefined,
      goal: okScore(goal, 400) ? goal : undefined,
      hours: hours ?? undefined,
    });
  }, [
    me,
    ready,
    step,
    role,
    satDate,
    score,
    noScore,
    goal,
    hours,
    study,
    miss,
    prior,
    told,
    classes,
    given,
  ]);

  // each step is measured (never what was answered)
  useEffect(() => {
    if (!ready) return;
    since.current = Date.now();
    track("form_step", { form: "onboarding", step: STEPS[step], kind: "view" });
  }, [ready, step]);

  // the account step, and leaving with the flow unfinished: which step it was, and how long they stayed
  const on = account ? "account" : STEPS[step];
  useEffect(() => {
    if (account) track("form_step", { form: "onboarding", step: "account", kind: "view" });
    if (account) since.current = Date.now();
    const leave = () => {
      const seconds = Math.min(3600, Math.round((Date.now() - since.current) / 1000));
      if (document.visibilityState === "hidden")
        track("form_step", { form: "onboarding", step: on, kind: "leave", seconds });
    };
    document.addEventListener("visibilitychange", leave);
    return () => document.removeEventListener("visibilitychange", leave);
  }, [account, on]);

  const answered: Record<StepName, boolean> = {
    hello: true,
    role: !!role,
    month: !!satDate,
    score: true,
    goal: true,
    gap: true,
    math: !!classes.math,
    english: !!classes.english,
    time: hours !== null,
    study: !!study,
    miss: !!miss,
    prior: !!prior,
    plan: true,
  };

  // the plan is on screen: a signed-in student's SAT date and goal go onto their account, so the
  // portal and the cohort form never ask for them again
  const kept = useRef(false);
  useEffect(() => {
    if (!ready || !signedIn || role === "parent" || STEPS[step] !== "plan" || kept.current) return;
    kept.current = true;
    void saveAnswersAction({
      satDate: satDate === NOT_SURE ? "" : satDate,
      goal: okScore(goal, 400) ? goal : "",
      classes: classes.math || classes.english ? classes : null,
    }).catch(() => {});
  }, [ready, signedIn, role, step, satDate, goal, classes]);

  const recommendation: Recommendation | null = useMemo(() => {
    if (!study || !miss || !prior || !satDate || hours === null || !okScore(goal, 400)) return null;
    const weeksToTest =
      satDate === NOT_SURE
        ? null
        : // whole Central days to it (src/lib/dates/test-day.ts), never the UTC midnight
          Math.max(1, Math.round((daysUntil(satDate) ?? 0) / 7));
    return recommendPlan({
      weeksToTest,
      cohortInTime: !call.cohortSat || call.cohortSat <= satDate,
      goalScore: Number(goal),
      baselineScore: noScore ? null : Number(score),
      hoursPerWeek: hours,
      independence: study,
      pace: miss,
      priorPrep: prior,
    });
  }, [satDate, goal, noScore, score, hours, study, miss, prior, call.cohortSat]);

  const move = (to: number) => {
    track("form_step", {
      form: "onboarding",
      step: at,
      kind: to > step ? "next" : "back",
      seconds: Math.min(3600, Math.round((Date.now() - since.current) / 1000)),
    });
    setBad("");
    setPicking(false);
    setDir(to > step ? 1 : -1);
    setStep(to);
  };
  /** The next question that has no answer yet. */
  const onward = () => {
    let to = step + 1;
    while (told.includes(STEPS[to])) to += 1;
    return to;
  };
  const onTo = (to: number) => (link ? window.location.assign(link) : move(to));
  const be = (who: Role, to: number) =>
    startParent(async () => {
      // no account yet: the choice is remembered, and the account made at the end becomes a parent's
      if (!signedIn) return move(to);
      await becoming.current;
      if (who === "student" && !isParent.current) {
        // Kept on the account at once, so no other page asks again; nothing waits for it. Not a server action: while
        // one is on its way Next holds the page's history, and the browser's Back lost the question before
        becoming.current = sayStudent();
        if (link) await becoming.current;
        return undone.current ? undefined : onTo(to);
      }
      // a request that never reached the server fails like a refused one, not with the error screen
      const ask = who === "parent" ? startParentAccountAction : startStudentAccountAction;
      const result = await ask().catch(() => ({ error: RESERVE.errors.server }));
      if ("error" in result) {
        // shown as the wait ends, not a moment before it: a tap in between was lost
        startTransition(() => {
          setBad(result.error);
          setPicking(false);
          setRole(null);
        });
        return;
      }
      setGiven((isParent.current = who === "parent"));
      // Back was pressed meanwhile: the question stays, and the other card turns the account round
      if (!undone.current) onTo(to);
    });
  /** A tapped choice: it shows as picked for a moment, then the flow moves on. */
  const pick = (apply: () => void, who?: Role, to = step + 1) => {
    if (picking || parentBusy) return;
    apply();
    setBad("");
    setPicking(true);
    undone.current = false;
    onItsWay.current = window.setTimeout(() => (who ? be(who, to) : move(onward())), 200);
  };
  /** Back, in the moment between a tap and the next question: the tap is taken back, and the question stays. */
  const unpick = () => {
    window.clearTimeout(onItsWay.current);
    undone.current = true;
    setPicking(false);
    if (at !== "hello" && at !== "role") return;
    setRole(null);
    setSure(who !== null);
  };
  function next() {
    if (!answered[at]) return;
    if (at === "score" && !okScore(score, 400)) return;
    // Continue answers with the score on the wheel, even after an earlier "not yet"
    if (at === "score" && noScore) setNoScore(false);
    if (at === "goal" && !okScore(goal, 400)) return;
    if (at === "role" && role) return void be(role, step + 1);
    // who they are is already known: the question after the opening is not asked
    if (at === "hello" && sure && role) return move(step + 2);
    if (step < STEPS.length - 1) move(onward());
  }
  function back() {
    let to = step - 1;
    while (to > 0 && (MOMENTS.includes(STEPS[to]) || (sure && STEPS[to] === "role"))) to -= 1;
    // going back is how to change an answer, so the ones a page gave can be changed too
    setTold([]);
    if (step > 0) move(Math.max(0, to));
  }

  const closeAccount = () => {
    setDir(-1);
    setAccount(null);
  };
  useBackKey({
    ready,
    depth: landing || made ? 0 : step + (account || lit ? 1 : 0),
    onBack: account ? closeAccount : lit ? unpick : back,
  });

  /** Signed in: opens the plan's next step. Signed out: the answers are already kept, so the account
   *  comes first. A student makes it on the next step of this flow; a parent on the sign-up page, and
   *  comes straight back to this plan. */
  // already signed in at the last screen: "Find my score" opens the level check, ready behind it
  const ahead = useLevelCheckAhead(
    ready && signedIn && role !== "parent" && at === "plan" && !landing && !made,
    () =>
      fetch("/api/auth/sync-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "student" }),
      })
  );
  async function continueTo(href: string) {
    if (signedIn && role !== "parent" && href === LEVEL_CHECK) {
      try {
        forgetOnDevice();
      } catch {
        // storage refused: nothing was kept
      }
      return ahead.go();
    }
    if (!signedIn) {
      track("form_step", { form: "onboarding", step: "plan", kind: "choice", value: "sign_up" });
      // where they were going is kept, so the new account lands there with no second tap
      try {
        sessionStorage.setItem(GO_NEXT, href);
      } catch {
        // storage refused: they come back to this screen and tap once more
      }
      if (role !== "parent") {
        setDir(1);
        setAccount(href);
        return;
      }
      setSubmitting(true);
      window.location.assign("/auth/sign-up?redirect_url=/onboarding");
      return;
    }
    setSubmitting(true);
    if (role !== "parent")
      await fetch("/api/auth/sync-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "student" }),
      }).catch(() => {});
    // to a payment page or the free call they may come back: the answers open again where they were
    if (href === LEVEL_CHECK)
      try {
        forgetKept();
      } catch {
        // nothing kept, nothing to clear
      }
    // a plan goes on the student's account: checkout says so to a parent with no student connected yet, and keeps
    // what they picked. It has to find a parent there, so the account becomes one first
    await becoming.current;
    window.location.assign(href);
  }

  // Back from making the account: go on to where the tap before sign-up was headed (never asked twice,
  // founder 2026-11-25). Only a path on this site is followed.
  const resumed = useRef(false);
  useEffect(() => {
    if (!ready || !signedIn || resumed.current) return;
    let next: string | null = null;
    if (STEPS[step] === "plan")
      try {
        next = sessionStorage.getItem(GO_NEXT);
        sessionStorage.removeItem(GO_NEXT);
      } catch {
        // nothing kept
      }
    // a parent headed for the level check stays here: their next step is sending the link. So does
    // anyone with nowhere kept to go: the flow shows as it is, and one more tap goes on
    if (
      (role === "parent" && next === LEVEL_CHECK) ||
      !next ||
      !next.startsWith("/") ||
      next.startsWith("//")
    )
      return setLanding(false);
    resumed.current = true;
    if (next === LEVEL_CHECK) {
      setLanding(false);
      return setMade(true);
    }
    void continueTo(next);
    // continueTo reads only what this effect already waits on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, signedIn, step]);

  // The next question comes in where the old one was, and the answer that was pressed is gone with it: the keyboard
  // and a screen reader go to the new question, not back to the top of the page.
  const shown = account ? "" : made ? "made" : at;
  const first = useRef(shown);
  useEffect(() => {
    if (!shown || first.current === shown) return;
    first.current = shown;
    const title = document.querySelector<HTMLElement>(".ob h1, .ob-moment .ob-say");
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, [shown]);

  const said: Record<StepName, string> = {
    hello: W.hello,
    role: W.role.say,
    month: W.month.say,
    score: W.score.say,
    goal: W.goal.say,
    gap: gapLine(noScore || !score ? null : Number(score), Number(goal), role === "parent"),
    math: W.math.say,
    english: W.english.say,
    time: W.time.say,
    study: W.study.say,
    miss: W.miss.say,
    prior: W.prior.say,
    plan: W.plan.say,
  };
  const moment = MOMENTS.includes(at);
  /** The welcome carries the two cards unless who this is was already known on arrival. */
  const askWho = at === "hello" && (!sure || chose);
  const isLast = at === "plan";

  // The valley is flown on with each answer (SiteValley), from where the home page opens to its far end.
  const flown = flownAt(step, STEPS.length);
  useEffect(() => {
    const ks = document.getElementById("ks");
    if (ks) ks.dataset.flown = String(flown);
    document.dispatchEvent(new CustomEvent("karman:fly", { detail: flown }));
  }, [flown]);

  const question = QUESTIONS.indexOf(at as (typeof QUESTIONS)[number]) + 1;
  const progressAt = question || QUESTIONS.filter((q) => STEPS.indexOf(q) < step).length + 1;

  const go = (
    <button
      type="submit"
      className="btn"
      disabled={!answered[at]}
      data-busy={parentBusy || undefined}
      suppressHydrationWarning
    >
      <span className="lb">
        {at === "hello"
          ? W.helloButton
          : parentBusy && role === "parent"
            ? W.role.parentBusy
            : W.next}
      </span>
    </button>
  );

  const problem = bad ? (
    <p className="rs-msg" role="alert">
      {bad}
    </p>
  ) : null;

  return (
    <StepFrame
      // no bars and no Back at the welcome, nor once the plan is on screen
      progress={
        at === "hello" || isLast || landing || made ? null : (
          <Progress
            total={QUESTIONS.length}
            at={progressAt}
            onBack={back}
            canBack={step > 0 && !parentBusy}
          />
        )
      }
    >
      {landing ? (
        <Guide say={FINDER.account.done} />
      ) : made ? (
        <ReadyStep />
      ) : account ? (
        <AccountStep
          onSigned={account === LEVEL_CHECK ? () => setMade(true) : undefined}
          forPlan={account !== LEVEL_CHECK}
          total={QUESTIONS.length}
          onBack={closeAccount}
        />
      ) : (
        <>
          {moment ? null : <Guide say={said[at]} />}
          <QuestionCard
            key={at}
            ref={card}
            style={{ "--guide-from": `${dir * 22}px` } as React.CSSProperties}
            last={isLast}
            onSend={next}
          >
            {moment ? (
              <Guide say={said[at]} big>
                {askWho ? (
                  <div
                    className="ob-roles"
                    role="radiogroup"
                    aria-label={W.role.headline}
                    onKeyDown={arrowKeys}
                  >
                    {(["student", "parent"] as const).map((r) => (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={lit && role === r}
                        key={r}
                        // the tap is the answer: the first question follows by itself
                        onClick={() =>
                          pick(
                            () => {
                              setRole(r);
                              setSure(true);
                              setChose(true);
                            },
                            r,
                            STEPS.indexOf("month")
                          )
                        }
                      >
                        {r === "parent" ? <ParentPicture /> : <StudentPicture />}
                        <b>{W.role[r][0]}</b>
                        <span>{W.role[r][1]}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {problem}
              </Guide>
            ) : (
              <div className="ob-card rs-start">
                {at === "role" && (
                  <>
                    <h1>{W.role.headline}</h1>
                    <div
                      className="ob-roles"
                      role="radiogroup"
                      aria-label={W.role.headline}
                      onKeyDown={arrowKeys}
                    >
                      {(["student", "parent"] as const).map((r) => (
                        <button
                          type="button"
                          role="radio"
                          aria-checked={lit && role === r}
                          key={r}
                          onClick={() => pick(() => setRole(r), r)}
                        >
                          {r === "parent" ? <ParentPicture /> : <StudentPicture />}
                          <b>{W.role[r][0]}</b>
                          <span>{W.role[r][1]}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {at === "month" && (
                  <>
                    <h1>{W.month.headline}</h1>
                    <Options
                      row
                      label={W.month.headline}
                      options={[...months, [NOT_SURE, W.month.notSure]]}
                      value={lit ? satDate || null : null}
                      onChange={(v) => pick(() => setSatDate(v))}
                    />
                  </>
                )}
                {at === "score" && (
                  <>
                    <h1>{W.score.headline}</h1>
                    <ScoreWheel
                      label={W.score.field}
                      value={score}
                      start={1000}
                      onChange={(v) => {
                        setScore(v);
                        // a score chosen on the wheel takes back an earlier "not yet"
                        if (noScore && v !== score) setNoScore(false);
                      }}
                    />
                    {/* no score yet: a tap is the answer, and the flow moves on (2026-12-21) */}
                    <button
                      type="button"
                      className="ob-skip"
                      aria-pressed={noScore}
                      onClick={() => pick(() => setNoScore(true))}
                    >
                      {W.score.none}
                    </button>
                  </>
                )}
                {at === "goal" && (
                  <>
                    <h1>{W.goal.headline}</h1>
                    <ScoreWheel
                      label={W.goal.field}
                      value={goal}
                      min={floor}
                      start={goalStart(noScore || !okScore(score, 400) ? null : Number(score))}
                      onChange={setGoal}
                    />
                  </>
                )}
                {(at === "math" || at === "english") && (
                  <ClassStep
                    key={at}
                    subject={at}
                    words={W[at]}
                    value={classes[at]}
                    onChange={(v) => setClasses((c) => ({ ...c, [at]: v }))}
                    onNone={() => pick(() => setClasses((c) => ({ ...c, [at]: NO_CLASS })))}
                  />
                )}
                {at === "time" && (
                  <>
                    <h1>{W.time.headline}</h1>
                    <Options
                      label={W.time.headline}
                      options={W.time.options}
                      value={lit ? hours : null}
                      onChange={(v) => pick(() => setHours(v))}
                    />
                  </>
                )}
                {at === "study" && (
                  <>
                    <h1>{W.study.headline}</h1>
                    <Options
                      label={W.study.headline}
                      options={pairs(W.study.options)}
                      value={lit ? study : null}
                      onChange={(v) => pick(() => setStudy(v))}
                    />
                  </>
                )}
                {at === "miss" && (
                  <>
                    <h1>{W.miss.headline}</h1>
                    <Options
                      label={W.miss.headline}
                      options={pairs(W.miss.options)}
                      value={lit ? miss : null}
                      onChange={(v) => pick(() => setMiss(v))}
                    />
                  </>
                )}
                {at === "prior" && (
                  <>
                    <h1>{W.prior.headline}</h1>
                    <Options
                      label={W.prior.headline}
                      options={pairs(W.prior.options)}
                      value={lit ? prior : null}
                      onChange={(v) => pick(() => setPrior(v))}
                    />
                  </>
                )}
                {isLast && recommendation ? (
                  <RecommendationStep
                    recommendation={recommendation}
                    satDate={satDate}
                    onContinue={continueTo}
                    submitting={submitting || ahead.busy}
                    parent={role === "parent"}
                    signedIn={signedIn}
                    call={call}
                  />
                ) : null}
                {problem}
                {/* the button is part of the glass, centred under the answer (founder, 2026-11-25). A
                  choice never has one: the tap is the answer. It shows there only while the parent
                  account is being made */}
                {!isLast && !(CHOICES.includes(at) && !parentBusy) ? (
                  <div className="ob-go">{go}</div>
                ) : null}
              </div>
            )}
            {/* the opening has no card, so its button stands alone under the fox */}
            {askWho ? others : null}
            {moment && !isLast && !askWho ? <div className="ob-go">{go}</div> : null}
          </QuestionCard>
        </>
      )}
    </StepFrame>
  );
}
