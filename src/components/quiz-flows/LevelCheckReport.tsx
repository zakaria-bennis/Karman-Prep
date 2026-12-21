"use client";
// The level check's result (founder, 2026-12-20: the first run ends in an estimated SAT score, then
// the free trial is offered "kind of like how Acely does it"). One piece of glass: the estimated
// score and its two halves, how far that is from the goal the student gave in the plan questions
// (kept in this browser, lib/onboarding/known.ts), and the three skills that cost the most points.
// A student on the Free plan gets one button, the free trial (TrialOffer, the portal's own), with
// "Ask a parent" beside it; a paying student gets the first skill to practice. Never a range, never
// called official. Every question's review sits under it, as on a practice test's report.
import Link from "next/link";
import { useEffect, useState } from "react";
import { markStartDone } from "@/app/dashboard/student/_portal/start/startStore";
import TrialOffer from "@/app/dashboard/student/_portal/trial/TrialOffer";
import { Card, Cta, Num, SectionHeader } from "@/components/portal";
import type { RunView } from "@/lib/assembler/run-types";
import { readKnown } from "@/lib/onboarding/known";
import { FlowFrame } from "./FlowFrame";
import { Go } from "./FlowStage";
import { LEVEL_CHECK_WORDS, costliest, goalLine, parentMessage } from "./level-check-words";
import { SkillsMoved } from "./RunEnd";
import { SectionReviews } from "./TestReport";
import type { ShellUser } from "./types";
import s from "./flows.module.css";

export function LevelCheckReport({
  user,
  run,
  exitHref,
}: {
  user: ShellUser;
  run: RunView;
  exitHref: string;
}) {
  const W = LEVEL_CHECK_WORDS;
  const result = run.result!;
  const predicted = result.predicted;
  const [goal, setGoal] = useState<number | null>(null);
  const [offer, setOffer] = useState(false);
  const [asked, setAsked] = useState<"sent" | "copied" | null>(null);
  // the goal was given before the account existed, so it is read after the first paint
  useEffect(() => {
    markStartDone("first");
    const kept = Number(readKnown().goal);
    setGoal(Number.isFinite(kept) && kept > 0 ? kept : null);
  }, []);
  const weak = costliest(result.skills);
  const line = predicted ? goalLine(predicted.total, goal) : null;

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
    <FlowFrame user={user} title={W.frame}>
      <Card>
        <section className={s.hero} aria-labelledby="report-title">
          <h2 className="kp-title" id="report-title">
            {W.title}
          </h2>
          {predicted && (
            <>
              <p className={s.bigScore}>
                <Num big>{predicted.total}</Num>
              </p>
              <p className={s.split}>
                <span>
                  Reading and Writing <Num count>{predicted.reading}</Num>
                </span>
                <span>
                  Math <Num count>{predicted.math}</Num>
                </span>
              </p>
            </>
          )}
          {line ? <p className={s.goalLine}>{line}</p> : null}
          <p className="kp-meta">{W.source}</p>
          {user.free ? (
            <>
              <div className={s.actions}>
                <Go onClick={() => setOffer(true)}>{W.trial}</Go>
              </div>
              <p className="kp-meta">{W.trialNote}</p>
              <div className={s.actions}>
                <button type="button" className="kp-link" onClick={() => void askParent()}>
                  {W.parent}
                </button>
                <Link className="kp-link" href={exitHref}>
                  {W.free}
                </Link>
              </div>
              {asked ? (
                <p className="kp-meta" role="status">
                  {asked === "sent" ? W.parentSent : W.parentCopied}
                </p>
              ) : null}
            </>
          ) : (
            <div className={s.actions}>
              {weak[0] && (
                <Cta href={`/learn/set/${encodeURIComponent(weak[0].skillId)}`}>
                  {W.practice} {weak[0].label}
                </Cta>
              )}
              <Link className="kp-link" href={exitHref}>
                {W.done}
              </Link>
            </div>
          )}
        </section>
      </Card>
      {weak.length > 0 && (
        <Card>
          <SectionHeader title={W.costing} note={W.costingNote} />
          <ol className={s.costList}>
            {weak.map((k) => (
              <li key={k.skillId}>
                <span className={s.skillName}>{k.label}</span>
                <span className={s.skillLevel}>
                  <Num>
                    {k.right} of {k.total}
                  </Num>{" "}
                  right
                </span>
                <Link className="kp-link" href={`/learn/set/${encodeURIComponent(k.skillId)}`}>
                  {W.practice}
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <Card>
        <SectionHeader title="Each section" />
        <ul className={s.sectionList}>
          {result.sections
            .filter((section) => section.total > 0)
            .map((section) => (
              <li key={section.key}>
                <span>{section.title}</span>
                <Num>
                  {section.right} of {section.total}
                </Num>
              </li>
            ))}
        </ul>
      </Card>
      <SkillsMoved skills={result.skills} title="Every skill you met" />
      <SectionReviews run={run} />
      {user.free ? <TrialOffer open={offer} onClose={() => setOffer(false)} /> : null}
    </FlowFrame>
  );
}
