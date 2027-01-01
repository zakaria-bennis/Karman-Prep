"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Empty, Panel, Pill, kit } from "@/components/portal-kit/kit";
import type { HeldMessage } from "@/lib/admin/portal/held";
import type { pausedForAdmin } from "@/lib/chat/pause";
import { Avatar } from "../_portal/ui";
import { Held, useHeld } from "../_portal/held";
import { saveLate } from "../_portal/late";
import { OpenList, OpenRow, op, useLeave, usePress } from "../_portal/opens";
import { yearOf } from "@/lib/admin/portal/year";
import ui from "../_portal/admin.module.css";
import {
  aboutSender,
  keepOut,
  letThrough,
  liftChatPause,
  warnSender,
  type AboutSender,
} from "./actions";
import { LongText } from "../_portal/long";
import { useDraft } from "../_portal/draft";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    ...yearOf(iso),
    hour: "numeric",
    minute: "2-digit",
  });

export function HeldList({
  list,
  kept,
  searched,
}: {
  list: HeldMessage[];
  kept: boolean;
  searched: boolean;
}) {
  const router = useRouter();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [said, setSaid] = useState<string | null>(null);
  const left = list.filter((m) => !gone.has(m.id));
  return (
    <>
      {left.length === 0 ? (
        <Empty
          title={searched ? "None with those words" : kept ? "None kept out" : "Nothing held"}
        />
      ) : (
        <OpenList label={kept ? "Kept out" : "Held messages"}>
          {left.map((m, i) => (
            <OpenRow
              key={m.id}
              id={m.id}
              i={i}
              lead={<Avatar name={m.sender.name} />}
              title={m.said || (m.question ? "Only a question" : "Only a picture")}
              detail={`${m.sender.name} to ${m.to}, ${when(m.at)}`}
              end={
                m.sender.warnings > 0 ? (
                  <Pill tone="warn">
                    {m.sender.warnings} {m.sender.warnings === 1 ? "warning" : "warnings"}
                  </Pill>
                ) : undefined
              }
            >
              <Message
                m={m}
                kept={kept}
                onGone={(words) => {
                  setGone((s) => new Set(s).add(m.id));
                  setSaid(words);
                  router.refresh();
                }}
              />
            </OpenRow>
          ))}
        </OpenList>
      )}
      <p role="status" className={said ? ui.note : ui.srOnly}>
        {said}
      </p>
    </>
  );
}

function Message({
  m,
  kept,
  onGone,
}: {
  m: HeldMessage;
  kept: boolean;
  onGone: (words: string) => void;
}) {
  const leave = useLeave();
  const { busy, problem, press } = usePress();
  const [warning, setWarning] = useState(false);
  const { words: reason, change: setReason, reset } = useDraft(`warning:${m.id}`);
  const [warned, setWarned] = useState(false);
  const it = { kind: m.kind, id: m.id };
  const done = (words?: string) => leave(() => onGone(words ?? "Done."));
  // once saved it is in the class's chat, or its sender is told: it waits a moment, with Undo
  const decide = (what: "let" | "keep", left: boolean) => {
    const go = () => (what === "let" ? letThrough(it) : keepOut(it));
    if (left)
      void saveLate(
        go(),
        what === "let" ? "A message was not let through." : "A message was not kept out."
      );
    else void press(what, go, done);
  };
  const { held, hold, undo } = useHeld<"let" | "keep">(decide);
  return (
    <>
      {m.said && <p className={op.quote}>{m.said}</p>}
      {m.question && (
        <p className={op.quote} style={{ whiteSpace: "pre-line" }}>
          {m.question}
        </p>
      )}
      {m.pictures.map((src) => (
        <a key={src} className={op.inline} href={src} target="_blank" rel="noreferrer">
          See the picture
        </a>
      ))}
      {m.why && (
        <dl className={op.facts}>
          <div>
            <dt>Held because</dt>
            <dd>{m.why}</dd>
          </div>
        </dl>
      )}
      {warning && (
        <label className={ui.field}>
          <span>What {m.sender.name} should change</span>
          <LongText
            className={ui.textarea}
            rows={2}
            most={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
      )}
      {held ? (
        <Held words={held === "let" ? "Letting it through" : "Keeping it out"} onUndo={undo} />
      ) : (
        <div className={op.buttons}>
          {warning ? (
            <>
              <button
                type="button"
                className={kit.go}
                disabled={reason.trim().length < 3}
                aria-busy={busy === "warn" || undefined}
                onClick={() =>
                  press(
                    "warn",
                    () => warnSender({ userId: m.sender.id, reason, about: it }),
                    () => {
                      setWarning(false);
                      reset();
                      setWarned(true);
                    }
                  )
                }
              >
                Give the warning
              </button>
              <button type="button" className={kit.quiet} onClick={() => setWarning(false)}>
                Back
              </button>
            </>
          ) : (
            <>
              {!kept && (
                <>
                  <button
                    type="button"
                    className={kit.go}
                    disabled={busy !== null}
                    onClick={() => hold("let")}
                  >
                    Let it through
                  </button>
                  <button
                    type="button"
                    className={kit.quiet}
                    disabled={busy !== null}
                    onClick={() => hold("keep")}
                  >
                    Keep it out
                  </button>
                </>
              )}
              <button type="button" className={kit.quiet} onClick={() => setWarning(true)}>
                Warn {m.sender.name.split(" ")[0]}
              </button>
              <Link className={kit.quiet} href={`/admin/people/${m.sender.id}`}>
                Their page
              </Link>
            </>
          )}
        </div>
      )}
      {problem ? (
        <Say tone="problem">{problem}</Say>
      ) : warned ? (
        <Say tone="done">Warning kept on their record.</Say>
      ) : null}
      <Before key={String(warned)} userId={m.sender.id} but={m.id} />
    </>
  );
}

const DID: Record<string, string> = {
  warn: "Warned",
  approve_message: "Let through",
  remove_message: "Kept out",
  lift_pause: "Pause lifted",
};

/** What else this person has had held, and what was done: read when the row opens. */
function Before({ userId, but }: { userId: string; but: string }) {
  const [about, setAbout] = useState<AboutSender | null>(null);
  useEffect(() => {
    let on = true;
    aboutSender({ userId }).then(
      (a) => on && setAbout(a),
      () => {}
    );
    return () => {
      on = false;
    };
  }, [userId]);
  const held = about?.held.filter((h) => h.id !== but) ?? [];
  const done = about?.done ?? [];
  if (!held.length && !done.length) return null;
  return (
    <details className={ui.sub}>
      <summary>
        <span>Before this</span>
      </summary>
      <dl className={ui.facts}>
        {done.map((d) => (
          <div key={d.id}>
            <dt>{when(d.at)}</dt>
            <dd>
              {DID[d.what] ?? d.what.replace(/_/g, " ")}
              {d.why && d.what === "warn" ? `: ${d.why}` : ""}
            </dd>
          </div>
        ))}
        {held.map((h) => (
          <div key={h.id}>
            <dt>{when(h.at)}</dt>
            <dd>{h.said || "A picture"}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

type PausedStudent = Awaited<ReturnType<typeof pausedForAdmin>>[number];

const WHY = {
  integrity: "Passing answers, more than once",
  content: "Sexual content",
} as const;

export function PausedList({ paused }: { paused: PausedStudent[] }) {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <>
      {paused.length > 0 && (
        <Panel title="Chat paused">
          {" "}
          <OpenList label="Students whose chat is paused">
            {paused.map((s, i) => (
              <OpenRow
                key={s.userUuid}
                id={s.userUuid}
                i={i}
                lead={<Avatar name={s.name} />}
                title={s.name}
                detail={`${WHY[s.reason]}, since ${when(s.pausedAt)}`}
                end={s.tutor ? undefined : <Pill tone="warn">No tutor</Pill>}
              >
                <Paused s={s} onLifted={() => setSaid(`${s.name} can chat again.`)} />{" "}
              </OpenRow>
            ))}{" "}
          </OpenList>{" "}
        </Panel>
      )}
      {/* always there, so what is said in it is read out even when the last row has gone */}
      <p role="status" className={said ? ui.note : ui.srOnly}>
        {said}
      </p>
    </>
  );
}

function Paused({ s, onLifted }: { s: PausedStudent; onLifted: () => void }) {
  const router = useRouter();
  const leave = useLeave();
  const { busy, problem, press } = usePress();
  return (
    <>
      <p className={op.quote}>
        {s.tutor
          ? "They can write only to their tutor until you or their tutor lift it."
          : "They have no tutor now, so only you can lift it."}
      </p>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy !== null || undefined}
          onClick={() =>
            press(
              "lift",
              () => liftChatPause({ userId: s.userUuid }),
              () =>
                leave(() => {
                  onLifted();
                  router.refresh();
                })
            )
          }
        >
          Lift the pause
        </button>
        <Link className={kit.quiet} href={`/admin/people/${s.userUuid}`}>
          Their page
        </Link>
      </div>
      {problem && <Say tone="problem">{problem}</Say>}
    </>
  );
}
