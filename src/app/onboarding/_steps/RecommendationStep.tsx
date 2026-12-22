"use client";

import { useRef, useState } from "react";
import { useSendStudentLink } from "@/components/parent/useSendStudentLink";
import { EveryPlan } from "@/components/plans/EveryPlan";
import { Sheet } from "@/components/plans/Sheet";
import type { PriceProps } from "@/components/site/deal/pricing-data";
import CallForm, { type CallMe, type CallWords } from "@/components/site/private/CallForm";
import { planSummary, type Recommendation } from "@/lib/onboarding/recommend-plan";
import { FINDER, FINDER_PARENT } from "./shared";

/** Where the level check is taken (12 Reading and Writing, 10 Math, an estimated score at the end). */
export const LEVEL_CHECK = "/learn/diagnostic";

/** What the pop-ups need, read on the server: every plan and the one the account already has (for
 *  "See every plan"), and the free-call form's words, today, and the account's name. */
export interface CallSetup {
  plans: PriceProps;
  owned: string | null;
  title: string;
  w: CallWords;
  today: string;
  me: CallMe | null;
}

/** The plan-finder's last screen (founder, 2026-12-20): the free level check, which ends in an
 *  estimated SAT score. The plan that fits is named in one quiet line, without its price; the level
 *  check's own result is where it is pitched. */
export function RecommendationStep({
  recommendation,
  onContinue,
  submitting,
  parent = false,
  signedIn = false,
  call,
}: {
  /** "Or book a free call first" and "See every plan" open over this page, on its landscape, instead
   *  of leaving for another page in another land (founder, 2026-11-29). */
  call: CallSetup;
  recommendation: Recommendation;
  /** Goes to the level check, or to the plan's own next step. Signed out, the account comes first. */
  onContinue: (href: string) => void | Promise<void>;
  submitting: boolean;
  /** A parent is answering for their student: the level check is the student's, so the parent sends them
   *  a link that makes the student's account, connects it to the parent's, and opens the level check. */
  parent?: boolean;
  /** Signed out, a parent makes their account first (onContinue goes to sign-up and back here). */
  signedIn?: boolean;
}) {
  const W = (parent ? FINDER_PARENT : FINDER).plan;
  const plan = planSummary(recommendation.planId);
  const { state, send } = useSendStudentLink(W.message);
  const sending = parent && signedIn;
  const [sheet, setSheet] = useState<"plans" | "call" | null>(null);
  // the private plan whose call is booked, sent along with the request
  const [callFor, setCallFor] = useState("");
  // what opened the pop-up, so focus goes back to it when the pop-up closes
  const opener = useRef<HTMLElement | null>(null);
  const shut = () => {
    setSheet(null);
    opener.current?.focus();
  };
  /** Every plan goes on its own way: checkout, or a seat. */
  const go = (_id: string, href: string) => void onContinue(href);
  const isPrivate = recommendation.planId.startsWith("private");
  return (
    <div className="ob-plan">
      <h1>{W.title}</h1>
      <p>{W.text}</p>
      <ul className="ob-gets">
        {W.gets.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <button
        type="button"
        className="btn"
        onClick={() => void (sending ? send() : onContinue(LEVEL_CHECK))}
        data-busy={submitting || state.kind === "busy" || undefined}
        suppressHydrationWarning
      >
        <span className="lb">
          {submitting || state.kind === "busy" ? W.busy : parent ? W.send : W.start}
        </span>
      </button>
      {parent && !signedIn ? <p className="ob-sent">{W.first}</p> : null}
      {!parent && !signedIn ? <p className="ob-sent">{W.free}</p> : null}
      {state.kind === "sent" || state.kind === "copied" || state.kind === "error" ? (
        <p className="ob-sent" role={state.kind === "error" ? "alert" : "status"}>
          {state.kind === "sent" ? W.shared : state.kind === "copied" ? W.sent : state.text}
        </p>
      ) : null}
      {state.kind === "ready" ? (
        <label className="ob-sent">
          {W.link}
          <input
            className="ob-link"
            readOnly
            value={state.url}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      ) : null}
      <p className="ob-also">
        {W.fits} <b>{plan.name}</b>.{" "}
        <button
          type="button"
          className="ob-quiet"
          onClick={(e) => {
            opener.current = e.currentTarget;
            go(recommendation.planId, plan.href);
          }}
        >
          {plan.action}
        </button>
      </p>
      <p className="ob-ways">
        <button
          type="button"
          className="ob-quiet"
          onClick={(e) => {
            opener.current = e.currentTarget;
            setSheet("plans");
          }}
        >
          {W.all}
        </button>
        {/* a private package is bought with no call; the free call stays, for a family that wants one */}
        {isPrivate && (
          <button
            type="button"
            className="ob-quiet"
            onClick={(e) => {
              opener.current = e.currentTarget;
              setCallFor(plan.name);
              setSheet("call");
            }}
          >
            {W.call}
          </button>
        )}
      </p>
      <EveryPlan
        plans={call.plans}
        owned={call.owned}
        best={recommendation.planId}
        open={sheet === "plans"}
        onClose={() => sheet === "plans" && shut()}
        onPick={go}
      />
      <Sheet open={sheet === "call"} onClose={shut} title={call.title} wide>
        <CallForm
          w={call.w}
          today={call.today}
          me={call.me}
          plan={callFor}
          after={{ label: W.backToPlan, onClick: shut }}
        />
      </Sheet>
    </div>
  );
}
