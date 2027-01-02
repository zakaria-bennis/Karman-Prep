"use client";
// The level check's result. It is built from the pieces of the full-length exam's ending (founder,
// 2026-12-21: "take elements from that and put them here"; ExamEnding.tsx, ExamNext.tsx): the same
// space glass, the score that climbs and slams, the mirrored glass rows with how much each skill cost, the
// two section cards with their colored bars, the fox's short talk, the colleges the score reaches,
// their study plan (LevelCheckPlan.tsx), and the card with the light that travels round it. The whole
// screen leads to that card (founder, 2026-12-21: "a sales pitch"): here it is the free trial (TrialOffer,
// the portal's own), with "Ask a parent" beside it; a paying student gets no offer, and nor does one in
// a school's class, who is sold nothing (founder, 2026-12-30). The goal is the
// one given in the plan questions, kept in this browser (lib/onboarding/known.ts). The score is an
// estimate and is called one; never a range, never official.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { markStartDone } from "@/app/dashboard/student/_portal/start/startStore";
import { usePlanFonts } from "@/components/plans/plan-fonts";
import TrialOffer from "@/app/dashboard/student/_portal/trial/TrialOffer";
import { useRise } from "@/components/learn/exam/ExamEnding";
import { ExamReach } from "@/components/learn/exam/ExamReach";
import { Mirror } from "@/components/learn/exam/Mirror";
import s from "@/components/learn/exam/exam.module.css";
import e from "@/components/learn/exam/ending.module.css";
import { Fox } from "@/components/portal/Fox";
import type { RunView } from "@/lib/assembler/run-types";
import { knownClasses, readKnown } from "@/lib/onboarding/known";
import { actionSaveStudyChoice } from "@/lib/portal/settings-actions";
import { FlowStage, Go } from "./FlowStage";
import type { Classes } from "@/lib/study-plan/classes";
import { useGiver } from "./given-by";
import { Steady } from "@/components/learn/Steady";
import { LevelCheckPlan } from "./LevelCheckPlan";
import { LevelCheckReview } from "./LevelCheckReview";
import {
  LEVEL_CHECK_WORDS as W,
  costliest,
  foxSays,
  goalLine,
  offerText,
  parentMessage,
  testedSkills,
} from "./level-check-words";
import type { ShellUser } from "./types";
import l from "./level-check.module.css";

const LIBRARY = { href: "/dashboard/student?page=library", label: "Library" };

/** How badly something went, from its share of the worst: red, orange or yellow. */
const severity = (share: number) => (share >= 0.8 ? "high" : share >= 0.5 ? "mid" : "low");

export function LevelCheckReport({
  user,
  run,
  exitHref,
  keep = false,
}: {
  user: ShellUser;
  run: RunView;
  exitHref: string;
  /** A student's own result: the days they study are kept with their account, for the plan on
   *  their home page. Off on the design page. */
  keep?: boolean;
}) {
  const giver = useGiver();
  const sells = !!user.free && !giver;
  const result = run.result!;
  const predicted = result.predicted;
  // skills are named as the Library names them (the Library's list)
  const tested = useMemo(() => testedSkills(result), [result]);
  const known = useMemo(
    () =>
      tested.of72
        ? tested.rows.map((k) => ({ id: k.skillId, right: k.right, total: k.total }))
        : [],
    [tested]
  );
  const total = predicted?.total ?? 400;
  const { value: shown, landed, rising } = useRise(total);
  const [goal, setGoal] = useState<number | null>(null);
  const [mine, setMine] = useState<{
    satDate: string | null;
    hours: number | null;
    days: number[] | null;
    classes: Classes | null;
  } | null>(null);
  const [size, setSize] = useState<{ days: number; exams: number } | null>(null);
  const [offer, setOffer] = useState(false);
  // the offer is set in faces of its own
  usePlanFonts(user.free);
  const [asked, setAsked] = useState<"sent" | "copied" | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const hasReview = run.sections.some((x) => x.questions.length > 0);
  // the account's own answers come first, so another device knows them too; what was only told to this
  // browser, before the account existed, fills in the rest after the first paint
  const told = user.told;
  useEffect(() => {
    markStartDone("first");
    const known = readKnown();
    const kept = Number(known.goal);
    setGoal(told?.goal ?? (Number.isFinite(kept) && kept > 0 ? kept : null));
    setMine({
      satDate: told?.satDate ?? (known.satDate || null),
      hours: told?.hours ?? known.hours ?? null,
      days: told?.days ?? null,
      classes: told?.classes ?? knownClasses(known),
    });
  }, [told]);
  // the plan's hours and days go with the account, a moment after the last change of a day
  const hours = mine?.hours ?? null;
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const keepDays = useCallback(
    (days: number[]) => {
      if (!keep) return;
      clearTimeout(saving.current);
      saving.current = setTimeout(() => {
        // a save that fails costs nothing here: the home page then builds the plan on its defaults
        void actionSaveStudyChoice({ hours, days }).catch(() => {});
      }, 800);
    },
    [keep, hours]
  );
  // the same settled sky as the exam's ending: full night in dark mode, full day in light
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-kp-settled", "");
    return () => root.removeAttribute("data-kp-settled");
  }, []);
  const weak = costliest(tested.rows);
  const worst = weak[0] ? weak[0].total - weak[0].right : 1;
  const line = goalLine(total, goal);
  const ahead = goal !== null && goal > total;
  const halves = [
    { name: "Reading and Writing", score: predicted?.reading ?? 200, subject: "reading" },
    { name: "Math", score: predicted?.math ?? 200, subject: "math" },
  ].map((half) => {
    const rows = result.sections.filter((x) => x.subject === half.subject);
    return {
      ...half,
      right: rows.reduce((n, x) => n + x.right, 0),
      total: rows.reduce((n, x) => n + x.total, 0),
    };
  });

  async function askParent() {
    const text = parentMessage(predicted?.total ?? null);
    const url = `${window.location.origin}/pricing`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text, url });
        setAsked("sent");
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setAsked("copied");
      }
    } catch {
      // the share sheet was closed: nothing was sent, and nothing needs saying
    }
  }

  return (
    <FlowStage back={LIBRARY}>
      <section className={`${s.pane} ${e.special}`} aria-labelledby="score">
        <div className={e.top}>
          <div className={e.mine}>
            <h1 id="score" className={s.label}>
              {W.label}
            </h1>
            <p
              className={e.number}
              data-state={landed ? "landed" : shown < total ? "climbing" : undefined}
              aria-live="polite"
              aria-label={`Your estimated score: ${total}`}
            >
              <Steady widest={total}>{shown}</Steady>
            </p>
            {/* the number swells over this line as it lands: it comes in after, as at a practice exam's end */}
            <p
              className={`${s.change} ${e.since} ${ahead ? "" : s.up}`}
              data-wait={rising || undefined}
              data-landed={landed || undefined}
            >
              {line ?? W.start}
            </p>
          </div>

          {weak.length > 0 && (
            <div className={`${s.block} ${s.rise}`} style={{ animationDelay: "350ms" }}>
              <h2 className={s.label}>{W.reinforce}</h2>
              <ul className={s.steps}>
                {weak.map((skill) => (
                  <li key={skill.skillId}>
                    <Link
                      className={`${s.step} ${e.glass}`}
                      data-sev={severity((skill.total - skill.right) / worst)}
                      href={
                        tested.of72
                          ? `/dashboard/student?page=library&skill=${encodeURIComponent(skill.skillId)}`
                          : `/learn/set/${encodeURIComponent(skill.skillId)}`
                      }
                    >
                      <Mirror />
                      <span className={e.what}>
                        <span className={s.stepName}>{skill.label}</span>
                        <span className={e.cost}>
                          <b>{skill.total - skill.right}</b> missed of {skill.total}
                        </span>
                      </span>
                      <span className={e.press} data-part="press">
                        {W.press}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className={s.sections}>
          {halves.map((half) => (
            <div
              key={half.name}
              className={`${s.section} ${s.rise}`}
              style={{ animationDelay: "550ms" }}
            >
              <div className={s.sectionTop}>
                <strong>{half.name}</strong>
                <span className={s.sectionScore}>{half.score}</span>
              </div>
              <div className={`${s.bar} ${e.pop}`} aria-hidden="true">
                <i
                  style={
                    { "--w": Math.max(4, ((half.score - 200) / 600) * 100) } as React.CSSProperties
                  }
                />
              </div>
              <p className={l.got}>
                You got <b>{half.right}</b> of {half.total} right.
              </p>
            </div>
          ))}
        </div>

        <div className={`${e.talk} ${s.rise}`} data-part="talk">
          <div className={e.fox} aria-hidden="true">
            <Fox size={96} />
          </div>
          <div className={e.said}>
            <p className={e.big}>
              {ahead ? (
                <>
                  You&apos;re at a <b>{total}</b> and want a <b>{goal}</b>
                </>
              ) : (
                <>
                  You&apos;re at a <b>{total}</b>
                </>
              )}
            </p>
            <ul className={e.todo}>
              {foxSays(weak).map((text, i) => (
                <li key={text} style={{ animationDelay: `${0.5 + i * 0.35}s` }}>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <ExamReach total={total} />

        {mine && (
          <LevelCheckPlan
            known={known}
            satDate={mine.satDate}
            hours={mine.hours}
            days={mine.days}
            classes={mine.classes}
            goal={ahead ? goal : null}
            onPlan={setSize}
            onDays={keepDays}
            {...(sells ? { onMore: () => setOffer(true), more: W.trial } : {})}
          />
        )}

        {sells && (
          <div className={`${e.offer} ${s.rise}`} data-part="offer">
            <i className={e.orbit} aria-hidden="true" />
            <div>
              <p className={s.label}>{W.offerLabel}</p>
              <h2 className={l.offerTitle}>{W.offerTitle}</h2>
              <p>{offerText(size)}</p>
            </div>
            <div className={e.offerGo}>
              <Go onClick={() => setOffer(true)}>{W.trial}</Go>
              <button type="button" className={s.quiet} onClick={() => void askParent()}>
                {W.parent}
              </button>
              {asked ? (
                <p className={l.asked} role="status">
                  {asked === "sent" ? W.parentSent : W.parentCopied}
                </p>
              ) : null}
            </div>
          </div>
        )}

        {/* Two ways on, each a real place (founder, 2026-12-21): every question with its answer,
            opened right here, and the portal, where a new student is shown round. */}
        <div className={`${s.actions} ${s.rise}`} style={{ animationDelay: "1100ms" }}>
          {hasReview && (
            <button
              type="button"
              className={s.quiet}
              aria-expanded={reviewing}
              onClick={() => setReviewing((on) => !on)}
            >
              {W.review}
            </button>
          )}
          <Link className={s.quiet} href={user.free ? exitHref : LIBRARY.href}>
            {user.free ? W.portal : W.library}
          </Link>
        </div>

        {hasReview && reviewing && <LevelCheckReview run={run} />}
      </section>
      {sells ? <TrialOffer open={offer} onClose={() => setOffer(false)} /> : null}
    </FlowStage>
  );
}
