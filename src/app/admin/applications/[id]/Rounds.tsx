"use client";

// The next step with one applicant, and only that step: ask them to the call, say it is over, ask them to the exam, say
// that is over, and decide. Every press that emails them says so.
import { useState } from "react";
import type { ApplyStatus } from "@/lib/apply/rules";
import { Confirm, Toast, useAction } from "../../_portal/client";
import ui from "../../_portal/admin.module.css";
import {
  askToRound,
  cardSent,
  decideApplication,
  examScore,
  goesOn,
  roundHeld,
  takeBack,
} from "../actions";

type Round = "call" | "exam";
export interface Standing {
  id: string;
  status: ApplyStatus;
  times: string[] | null;
  join: string | null;
  /** The time they chose. */
  at: string | null;
  callHeld: boolean;
  examHeld: boolean;
  through: boolean;
  score: number | null;
  /** When each thank-you was sent to this person, on any application. */
  cards: Record<Round, string | null>;
  amounts: Record<Round, string>;
  accountOpened: boolean;
}
const NAME = { call: "teaching call", exam: "exam" } as const;
const say = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
type Do = ReturnType<typeof useAction>;

/** The times they can choose from, by his own clock, and where they meet. */
function Ask({ of, a, act }: { of: Round; a: Standing; act: Do }) {
  const [times, setTimes] = useState<string[]>([]);
  const [next, setNext] = useState("");
  const [join, setJoin] = useState(a.join ?? "");
  // one that is typed but not added yet counts too
  const all = [...new Set(next ? [...times, new Date(next).toISOString()] : times)].sort();
  return (
    <>
      <div className={ui.cols}>
        <label className={ui.field}>
          <span>A time they can choose, by your clock</span>
          <input
            className={ui.input}
            type="datetime-local"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </label>
        <label className={ui.field}>
          <span>The link to join</span>
          <input
            className={ui.input}
            type="url"
            placeholder="https://"
            value={join}
            maxLength={500}
            onChange={(e) => setJoin(e.target.value)}
          />
        </label>
      </div>
      {times.length ? (
        <div className={ui.chips} role="group" aria-label="Times they can choose">
          {times.map((t) => (
            <button
              key={t}
              type="button"
              className={ui.btn}
              data-kind="small"
              aria-label={`Take away ${say(t)}`}
              onClick={() => setTimes(times.filter((x) => x !== t))}
            >
              {say(t)} ×
            </button>
          ))}
        </div>
      ) : null}
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          disabled={!next || all.length > 12}
          onClick={() => {
            setTimes(all);
            setNext("");
          }}
        >
          Add another time
        </button>
        <Confirm
          disabled={act.pending || !all.length || !join.trim()}
          sure={`Email them ${all.length === 1 ? "this time" : `these ${all.length} times`}?`}
          onConfirm={() =>
            act.run(() => askToRound({ id: a.id, round: of, times: all, join: join.trim() }))
          }
        >
          {a.times ? "Offer these times instead" : `Ask them to the ${NAME[of]}`}
        </Confirm>
      </div>
    </>
  );
}

/** Asked, and not held yet. */
function Waiting({ of, a, act }: { of: Round; a: Standing; act: Do }) {
  const [by, setBy] = useState("");
  return (
    <>
      <p>
        {a.at
          ? `The ${NAME[of]} is ${say(a.at)}, by your clock.`
          : `They have not chosen a time for the ${NAME[of]} yet.`}{" "}
        {a.join ? (
          <a className={ui.link} href={a.join} target="_blank" rel="noreferrer">
            Join
          </a>
        ) : null}
      </p>
      {a.at ? null : (
        <p className={ui.note}>They can choose: {(a.times ?? []).map(say).join("; ")}.</p>
      )}
      {of === "exam" ? (
        <label className={ui.field}>
          <span>The day they hear your decision by</span>
          <input
            className={ui.input}
            type="date"
            value={by}
            onChange={(e) => setBy(e.target.value)}
          />
        </label>
      ) : null}
      <div className={ui.actions}>
        <Confirm
          disabled={act.pending || (of === "exam" && !by)}
          sure={of === "exam" ? "Over, and email them the day?" : "It took place?"}
          onConfirm={() =>
            act.run(() => roundHeld({ id: a.id, round: of, ...(by ? { decideBy: by } : {}) }))
          }
        >
          The {NAME[of]} is over
        </Confirm>
      </div>
      <details className={ui.fold}>
        <summary>Offer other times</summary>
        <div className={ui.foldBody}>
          <p className={ui.note}>The time they have now is let go, and they get a new email.</p>
          <Ask of={of} a={a} act={act} />
        </div>
      </details>
    </>
  );
}

function Card({ of, a, act }: { of: Round; a: Standing; act: Do }) {
  const sent = a.cards[of];
  return sent ? (
    <p className={ui.note}>
      The {a.amounts[of]} for the {NAME[of]} was sent on {say(sent)}. One to a person.
    </p>
  ) : (
    <div className={ui.actions}>
      <Confirm
        disabled={act.pending}
        sure="You have sent it yourself?"
        onConfirm={() => act.run(() => cardSent({ id: a.id, round: of }))}
      >
        Mark the {a.amounts[of]} as sent
      </Confirm>
    </div>
  );
}

function Score({ a, act }: { a: Standing; act: Do }) {
  const [score, setScore] = useState(a.score === null ? "" : String(a.score));
  const was = a.score === null ? "" : String(a.score);
  return (
    <>
      <label className={ui.field}>
        <span>What the exam came to. Only you see it</span>
        <input
          className={ui.input}
          inputMode="numeric"
          maxLength={4}
          value={score}
          onChange={(e) => setScore(e.target.value.replace(/\D/g, ""))}
        />
      </label>
      <div className={ui.actions}>
        <button
          type="button"
          className={ui.btn}
          disabled={act.pending || score === was}
          onClick={() =>
            act.run(() => examScore({ id: a.id, score: score ? Number(score) : null }))
          }
        >
          Save the score
        </button>
      </div>
    </>
  );
}

export default function Rounds({ a }: { a: Standing }) {
  const act = useAction();
  const { status } = a;
  const decide = (yes: boolean) => act.run(() => decideApplication({ id: a.id, yes }));
  const no =
    status === "new" || status === "call" || status === "exam" || status === "accepted" ? (
      <Confirm
        disabled={act.pending || a.accountOpened}
        sure="Decline and email them?"
        onConfirm={() => decide(false)}
      >
        Decline
      </Confirm>
    ) : null;
  return (
    <>
      {status === "new" ? <Ask of="call" a={a} act={act} /> : null}
      {status === "call" && !a.callHeld ? <Waiting of="call" a={a} act={act} /> : null}
      {status === "call" && a.callHeld ? (
        <>
          <Card of="call" a={a} act={act} />
          {a.through ? (
            <p className={ui.note}>They know that they go on. Next, ask them to the exam.</p>
          ) : (
            <div className={ui.actions}>
              <Confirm
                disabled={act.pending}
                sure="Email them that they go on?"
                onConfirm={() => act.run(() => goesOn({ id: a.id }))}
              >
                They go on to the exam
              </Confirm>
              <p className={ui.note}>
                {a.cards.call
                  ? `The email speaks of the ${a.amounts.call} gift card.`
                  : `Mark the ${a.amounts.call} first, and the email speaks of it.`}
              </p>
            </div>
          )}
          {/* the join link of the call is not the exam's */}
          <Ask of="exam" a={{ ...a, times: null, join: null }} act={act} />
        </>
      ) : null}
      {status === "exam" && !a.examHeld ? <Waiting of="exam" a={a} act={act} /> : null}
      {status === "exam" && a.examHeld ? (
        <>
          <Score a={a} act={act} />
          <Card of="exam" a={a} act={act} />
        </>
      ) : null}
      {(status === "accepted" || status === "declined") && a.callHeld ? (
        <Card of="call" a={a} act={act} />
      ) : null}
      {(status === "accepted" || status === "declined") && a.examHeld ? (
        <>
          <Score a={a} act={act} />
          <Card of="exam" a={a} act={act} />
        </>
      ) : null}
      <div className={ui.actions}>
        {status === "exam" && a.examHeld ? (
          <Confirm
            disabled={act.pending}
            sure="Accept and email them?"
            onConfirm={() => decide(true)}
          >
            Accept
          </Confirm>
        ) : null}
        {no}
        {status === "declined" ? (
          <button
            type="button"
            className={ui.btn}
            disabled={act.pending}
            onClick={() => act.run(() => takeBack({ id: a.id }))}
          >
            Take the no back
          </button>
        ) : null}
      </div>
      <Toast said={act.said} />
    </>
  );
}
