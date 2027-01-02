"use client";

// Right after payment (founder, 2026-11-13: "pay first"): the few questions that get the student started,
// asked as a flight seen through a bird's eyes, from high above the clouds down through the valley. The
// valley moves on with each answer (karman:fly, SiteValley). Karman the fox
// does the talking; he is the earnable fox face from the quiz engine. The buyer has already paid, so this
// is a welcome, not a hurdle: four short questions, saved once at the end. The last step is the way in
// (founder, 2026-11-28): the SAT score report to upload, or the placement exam and the day it is due
// (EntryStep), with the student's own link to an account that belongs to this seat alone and works once.
// Words: reserve-copy.ts (start) and score-reports/copy.ts. Styles: app/onboarding/intake.css and
// seat-entry.css.
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Guide } from "@/app/onboarding/_steps/Guide";
import { Progress } from "@/app/onboarding/_steps/Parts";
import { ScoreWheel } from "@/app/onboarding/_steps/ScoreWheel";
import { StepFrame } from "@/app/onboarding/_steps/StepFrame";
import { RESERVE_STEPS, reserveBaseAt, reserveDriftAt } from "@/app/onboarding/_steps/shared";
import { saveStart } from "@/app/(site)/reserve/actions";
import { track } from "@/lib/analytics/client";
import { NEEDS_CODE } from "@/lib/perf/early-forms";
import { okScore } from "@/lib/marketing/lead-rules";
import { readKnown } from "@/lib/onboarding/known";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import type { StudentHas } from "@/lib/reserve/types";
import { CLASS_TIMES, HARDEST } from "@/lib/reserve/schemas";
import EntryStep from "@/components/score-report/EntryStep";
import { fillFor } from "@/components/score-report/ScoreReportUpload";
import { SCORE_REPORT } from "@/lib/score-reports/copy";
import { prefersStill } from "@/lib/painting/motion";

const W = RESERVE.start;
const STEPS = RESERVE_STEPS;
type Step = (typeof STEPS)[number];
/** The steps that ask something: one segment of the progress each. */
const QUESTIONS: Step[] = ["score", "goal", "hardest", "times", "note"];
type Hardest = (typeof HARDEST)[number];
type Time = (typeof CLASS_TIMES)[number];

export default function RegistrationFlight({
  token,
  parentToken,
  name,
  filledBy,
  claimed = false,
  registered = false,
  mine = false,
  known: fromSeat,
  due = null,
  opens = null,
  has = "unknown",
}: {
  token: string;
  /** Opens the parent portal for this seat (the parents' own link). */
  parentToken: string;
  /** The student's first name. */
  name: string;
  /** Who filled in the reservation: the landing offers a link to send, or the account button itself. */
  filledBy: "parent" | "student";
  /** The seat already has its account. */
  claimed?: boolean;
  /** The questions were answered on an earlier visit: open on the last step. */
  registered?: boolean;
  /** The visitor is signed in to the account that reserved the seat. */
  mine?: boolean;
  /** What the seat already knows (an earlier visit), so it is not asked again. */
  known?: { score: string; goal: string };
  /** The day the placement exam is due ("YYYY-MM-DD"), when the seat's cohort is chosen. */
  due?: string | null;
  /** When a seat opens, in words ("on February 15, two weeks before the first
   *  class"); null when it is open today. */
  opens?: string | null;
  /** The plan the student has until then, when it can be told. */
  has?: StudentHas;
}) {
  const mineText = opens ? W.last.mineTextLater[has].replace("{opens}", opens) : W.last.mineText;
  const after: [string, string][] = opens
    ? [
        [W.last.steps[0][0], W.last.stepLater[has].replace("{opens}", opens)],
        ...W.last.steps.slice(1),
      ]
    : W.last.steps;
  const [step, setStep] = useState(registered ? STEPS.length - 1 : 0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [score, setScore] = useState("");
  const [noScore, setNoScore] = useState(false);
  const [goal, setGoal] = useState("");
  const [hardest, setHardest] = useState<Hardest | null>(null);
  const [times, setTimes] = useState<Time[]>([]);
  const [note, setNote] = useState("");
  const [bad, setBad] = useState("");
  /** Other answers are on the seat already: said once, then the button only goes on. */
  const [kept, setKept] = useState(false);
  /** What the first press that got no answer sent: it may well have been saved. */
  const unanswered = useRef<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const card = useRef<HTMLDivElement & HTMLFormElement>(null);
  const at: Step = STEPS[step];
  // The words are written about the student ("{name} is ready"). When the student is the one reading,
  // they are said to them ("you're ready"); only the welcome keeps their name.
  const say = (t: string) =>
    filledBy === "student"
      ? t
          .replaceAll("Welcome, {name}", `Welcome, ${name}`)
          .replaceAll("is {name}", "are you")
          .replaceAll("{name} is", "you're")
          .replaceAll("{name} takes", "you take")
          .replaceAll("{name}'s", "your")
          .replaceAll("{name}", "you")
          .replace(
            /(^|[.?!] )([a-z])/g,
            (_, gap: string, letter: string) => gap + letter.toUpperCase()
          )
      : t.replaceAll("{name}", name);
  const claim = `/reserve/claim?r=${encodeURIComponent(token)}`;

  // The flight: each answer is a leg, and between answers the view keeps drifting forward, so the
  // landscape is never still. Each step is measured (never what was answered).
  useEffect(() => {
    const ks = document.getElementById("ks");
    const base = reserveBaseAt(step);
    const most = reserveDriftAt(step);
    let drift = 0;
    const fly = (p: number) => {
      if (ks) ks.dataset.flown = String(p);
      document.dispatchEvent(new CustomEvent("karman:fly", { detail: p }));
    };
    fly(base);
    const t = setInterval(() => {
      if (document.hidden || prefersStill() || drift >= most) return;
      drift += 0.0009;
      fly(base + drift);
    }, 160);
    track("form_step", { form: "reserve", step: `start-${STEPS[step]}`, kind: "view" });
    // each new question is read out, and the next Tab starts at it: the keyboard was left at the top of the page
    const on = (q: string) => card.current?.querySelector<HTMLElement>(q);
    if (step > 0) (on("input[type='text']") ?? on("h1"))?.focus();
    return () => {
      clearInterval(t);
    };
  }, [step]);

  const go = (to: number) => {
    setBad("");
    setKept(false);
    setDir(to > step ? 1 : -1);
    setStep(to);
  };
  // the scores, when the sign-up questions already asked for them (lib/onboarding/known.ts): filled
  // in, and those two steps are left out
  const [known, setKnown] = useState(false);
  useEffect(() => {
    const k = readKnown();
    const theirGoal = fromSeat?.goal || k.goal;
    const theirScore = fromSeat?.score || k.score;
    if (!theirGoal || !(theirScore || k.noScore)) return;
    setScore(theirScore ?? "");
    setNoScore(!theirScore);
    setGoal(theirGoal);
    setKnown(true);
  }, [fromSeat]);
  // the last step asks for the score report when there is an SAT score, else the placement exam
  const hasScore = registered ? Boolean(fromSeat?.score) : !noScore && okScore(score, 400);
  // the family may swap between the two on the last step: Karman's line follows
  const [swapped, setSwapped] = useState<boolean | null>(null);
  const uploading = swapped ?? hasScore;
  // the questions actually asked: the count Karman names, and the segments of the progress
  const asked = QUESTIONS.filter((q) => !(known && (q === "score" || q === "goal")));
  const back = () => {
    if (known && at === "hardest") return go(0);
    go(STEPS[step - 1] === "gap" ? step - 2 : step - 1);
  };

  /** A check failed: say so, and put the cursor back in the field. */
  const fail = (msg: string) => {
    setBad(msg);
    card.current?.querySelector<HTMLElement>("input[type='text']")?.focus();
  };
  const next = () => {
    if (at === "score" && !noScore && !okScore(score, 400)) return fail(W.errors.score);
    if (at === "goal" && !okScore(goal, 400)) return fail(W.errors.score);
    if (at === "hardest" && !hardest) return;
    if (at === "times" && !times.length) return setBad(W.errors.times);
    if (at === "hello" && known) return go(STEPS.indexOf("gap"));
    if (at !== "note" || kept) return go(step + 1);
    start(async () => {
      const answers = {
        token,
        startScore: noScore ? "" : score,
        goalScore: goal,
        hardest,
        times,
        note,
      };
      const sent = JSON.stringify(answers);
      const res = await saveStart(answers).catch(() => null);
      if (!res) unanswered.current ??= sent;
      // a save that never reached the server fails like a refused one, not with the error screen
      if (!res?.ok && res?.error !== "student") return setBad(W.errors.server);
      // saved already: by the press here that got no answer, or before, and then these were not
      if (!res.ok && unanswered.current !== sent) {
        setKept(true);
        return setBad(W.errors.student);
      }
      track("form_step", { form: "reserve", step: "start-note", kind: "next" });
      go(step + 1);
    });
  };

  const gap = () => {
    const d = Number(goal) - Number(score);
    return noScore || d <= 0
      ? W.gapNoStart.replace("{to}", goal)
      : W.gap.replace("{from}", score).replace("{to}", goal).replace("{gap}", String(d));
  };
  const said: Record<Step, string> = {
    hello: say(W.hello).replace("{count}", W.counts[asked.length] ?? W.counts[5]),
    score: say(W.score.say),
    goal: W.goal.say,
    gap: gap(),
    hardest: W.hardest.say,
    times: W.times.say,
    note: W.note.say,
    entry: fillFor(filledBy === "student" ? null : name)(
      uploading ? SCORE_REPORT.entry.sayReport : SCORE_REPORT.entry.sayPlacement
    ),
  };
  const moment = at === "hello" || at === "gap" || at === "entry";
  // the last step sends nothing itself, and holds the scores' own form (ScoreReportUpload): a form inside a form
  // is sent by the browser as the outer one, which lost the scores and the seat's link
  const asks = at !== "entry";
  const Step = asks ? "form" : "div";

  /** The student's own link: shared with the phone's share sheet where there is one, or copied. */
  const send = async () => {
    const url = new URL(claim, location.origin).href;
    track("form_step", {
      form: "reserve",
      step: "start-entry",
      kind: "choice",
      value: "send-link",
    });
    try {
      if (navigator.share) return await navigator.share({ text: `${W.last.shareText} ${url}` });
    } catch {
      // the share sheet was closed: fall through to copying
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // nothing more to try: the link is also in the confirmation email
    }
  };

  const number = (
    value: string,
    set: (v: string) => void,
    label: string,
    off = false,
    min = 400
  ) => (
    <ScoreWheel
      label={label}
      value={value}
      off={off}
      min={min}
      start={Math.min(1600, min === 400 ? 1200 : min + 150)}
      onChange={set}
    />
  );

  const body: Partial<Record<Step, ReactNode>> = {
    score: (
      <>
        <h1 tabIndex={-1}>{W.score.headline}</h1>
        {number(score, setScore, W.score.field, noScore)}
        <label className="ob-tick">
          <input
            type="checkbox"
            checked={noScore}
            onChange={(e) => {
              setNoScore(e.target.checked);
              setBad("");
            }}
          />
          <span>{W.score.none}</span>
        </label>
        {noScore ? <p className="rs-why">{say(W.score.noneNote)}</p> : null}
      </>
    ),
    goal: (
      <>
        <h1 tabIndex={-1}>{say(W.goal.headline)}</h1>
        {number(
          goal,
          setGoal,
          W.goal.field,
          false,
          noScore || !okScore(score, 400) ? 400 : Number(score)
        )}
      </>
    ),
    hardest: (
      <>
        <h1 tabIndex={-1}>{W.hardest.headline}</h1>
        <div className="ob-opts" role="radiogroup" aria-label={W.hardest.headline}>
          {HARDEST.map((k) => (
            <button
              type="button"
              role="radio"
              aria-checked={hardest === k}
              key={k}
              onClick={() => {
                // the tap is the answer: it shows for a moment, then the next question comes
                setHardest(k);
                window.setTimeout(() => go(step + 1), 220);
              }}
            >
              {W.hardest.options[k]}
            </button>
          ))}
        </div>
      </>
    ),
    times: (
      <>
        <h1 tabIndex={-1}>{say(W.times.headline)}</h1>
        <div className="ob-opts" role="group" aria-label={say(W.times.headline)}>
          {CLASS_TIMES.map((k) => (
            <button
              type="button"
              aria-pressed={times.includes(k)}
              key={k}
              onClick={() => {
                setTimes((t) => (t.includes(k) ? t.filter((x) => x !== k) : [...t, k]));
                setBad("");
              }}
            >
              {W.times.options[k]}
            </button>
          ))}
        </div>
      </>
    ),
    note: (
      <>
        <h1 tabIndex={-1}>{W.note.headline}</h1>
        <label className="rs-pill" data-filled={note ? true : undefined}>
          <span>{W.note.field}</span>
          <input
            type="text"
            maxLength={400}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </>
    ),
  };

  const last = (
    <div className="ob-cards">
      <section className="ob-card ob-entry">
        <EntryStep
          hasScore={hasScore}
          due={due}
          name={filledBy === "student" ? null : name}
          seat={token}
          onSwap={setSwapped}
        />
      </section>
      <section className="ob-card ob-link">
        {claimed && mine && filledBy === "student" ? (
          // the student reserved with their own account: the seat is already on it
          <>
            <h2>{W.last.mineTitle}</h2>
            <p>{mineText}</p>
            <a className="btn" href="/dashboard/student?welcome=1" suppressHydrationWarning>
              <span className="lb">{W.last.mineOpen}</span>
            </a>
          </>
        ) : claimed ? (
          <>
            <h2>{say(W.last.studentTitle)}</h2>
            <p>{RESERVE.welcome.claimed}</p>
            <a className="btn" href="/auth/sign-in?redirect_url=/portal" suppressHydrationWarning>
              <span className="lb">{RESERVE.welcome.signIn}</span>
            </a>
          </>
        ) : filledBy === "student" ? (
          <>
            <h2>{W.last.mineTitle}</h2>
            <p>{mineText}</p>
            <a className="btn" href={claim} suppressHydrationWarning>
              <span className="lb">{W.last.mine}</span>
            </a>
          </>
        ) : (
          <>
            <h2>{say(W.last.studentTitle)}</h2>
            <p>{say(W.last.studentText)}</p>
            <button type="button" className="btn" onClick={send} suppressHydrationWarning>
              <span className="lb">{copied ? W.last.copied : say(W.last.share)}</span>
            </button>
          </>
        )}
      </section>
      {filledBy === "parent" ? (
        <section className="ob-card ob-link">
          <h2>{W.last.parentTitle}</h2>
          <p>{mine ? W.last.parentTextMine : W.last.parentText}</p>
          <a
            className="btn"
            href={
              mine
                ? "/dashboard/parent?welcome=1"
                : `/reserve/parent?p=${encodeURIComponent(parentToken)}`
            }
            suppressHydrationWarning
          >
            <span className="lb">{W.last.parentButton}</span>
          </a>
        </section>
      ) : null}
      <section className="ob-card ob-after">
        <h2>{W.last.then}</h2>
        <ol>
          {after.map(([when, what]) => (
            <li key={when}>
              <b>{when}</b>
              <span>{say(what)}</span>
            </li>
          ))}
        </ol>
        <p className="rs-why">{W.last.help}</p>
      </section>
    </div>
  );

  const goButton = (
    <button type="submit" className="btn" data-busy={busy || undefined} suppressHydrationWarning>
      <span className="lb">
        {at === "hello"
          ? W.helloButton
          : at === "note" && !kept
            ? busy
              ? W.saving
              : W.finish
            : W.next}
      </span>
    </button>
  );

  return (
    <StepFrame
      long={at === "entry"}
      progress={
        at === "entry" || at === "hello" ? null : (
          <Progress
            total={asked.length}
            at={asked.indexOf(at) + 1 || asked.indexOf("goal") + 2}
            onBack={back}
            canBack={step > 0 && !busy}
          />
        )
      }
    >
      {moment ? null : <Guide say={said[at]} />}

      <Step
        key={at}
        ref={card}
        className="rs-start"
        style={{ "--guide-from": `${dir * 22}px` } as React.CSSProperties}
        {...(asks && {
          ...NEEDS_CODE,
          noValidate: true,
          onSubmit: (e: React.FormEvent) => {
            e.preventDefault();
            if (!busy) next();
          },
        })}
      >
        {moment ? (
          <Guide say={said[at]} big />
        ) : (
          <div className="ob-card rs-start">
            {body[at]}
            {bad ? (
              <p className="rs-msg" role="alert">
                {bad}
              </p>
            ) : null}
            {/* the button is part of the glass, centred; a question answered by one tap has none */}
            {at === "hardest" ? null : <div className="ob-go">{goButton}</div>}
          </div>
        )}
        {at === "entry" ? last : moment ? <div className="ob-go">{goButton}</div> : null}
        {/* the scores were filled in from what was said before: one tap puts them right */}
        {at === "gap" && known ? (
          <button
            type="button"
            className="ob-quiet ob-fix"
            onClick={() => {
              setKnown(false);
              go(STEPS.indexOf("score"));
            }}
          >
            {W.fixScores}
          </button>
        ) : null}
      </Step>
    </StepFrame>
  );
}
