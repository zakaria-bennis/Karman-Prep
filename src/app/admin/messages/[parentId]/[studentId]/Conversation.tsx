"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { POP, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { Empty, glass, kit } from "@/components/portal-kit/kit";
import type { SupportContext } from "@/lib/tutor-parent/server";
import { KIND_LABEL, type FamilyMessage } from "@/lib/parent/messages-model";
import { SUPPORT } from "@/lib/tutor-parent/model";
import { useStill } from "@/lib/painting/useStill";
import { Avatar, Chevron } from "../../../_portal/ui";
import { op, usePress } from "../../../_portal/opens";
import ui from "../../../_portal/admin.module.css";
import { markHandled, putDraftAway, redraft, sendReply } from "../../actions";
import { yearOf } from "@/lib/admin/portal/year";
import c from "./conversation.module.css";
import { useDraft } from "../../../_portal/draft";
import { LongLine, LongText } from "../../../_portal/long";

interface Draft {
  id: string;
  text: string;
  status: string;
  by: string | null;
  edited: boolean;
  asked: string | null;
  at: string;
}

/** As many as loadFamilyThread reads. */
const SHOWN = 200;
const part = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", ...o });
const dayOf = (iso: string) =>
  part(iso, { weekday: "long", month: "short", day: "numeric", ...yearOf(iso) });
const clock = (iso: string) => part(iso, { hour: "numeric", minute: "2-digit" });

export default function Conversation({
  who,
  parent,
  student,
  plan,
  asked,
  messages,
  linked,
  waits,
  assistant,
  read,
  drafts,
}: {
  who: { parentId: string; studentId: string };
  parent: string;
  student: string;
  /** The student's plan by name; null when it could not be read. */
  plan: string | null;
  /** What this parent wrote to the tutor about a payment, waiting for him. */
  asked: SupportContext | null;
  messages: FamilyMessage[];
  /** False once the parent and the student were unlinked: a reply would reach nobody. */
  linked: boolean;
  /** The assistant had marked it as his to answer. */
  waits: boolean;
  assistant: boolean;
  read: { asking: string | null; summary: string } | null;
  drafts: Draft[];
}) {
  const router = useRouter();
  const still = useStill();
  const draft = drafts.find((d) => d.status === "drafted") ?? null;
  // what he typed, until it is sent; before he types, the assistant's draft
  const family = `${who.parentId}:${who.studentId}`;
  const {
    words: text,
    typed,
    change: setReply,
    empty: replySent,
    reset: backToDraft,
  } = useDraft(`reply:${family}`, draft?.text ?? "");
  const { words: ask, change: setAsk, reset: askSent } = useDraft(`ask-draft:${family}`);
  const [said, setSaid] = useState<string | null>(null);
  const { busy, problem, press } = usePress();
  const blanks = /\[[^\]]+\]/.test(text);
  const open = messages.filter((m) => m.from === "parent" && m.status === "open").length;
  // a long conversation opens at its newest message, and stays there when one is sent
  const thread = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [messages.length]);
  const done = (message?: string) => {
    setSaid(message ?? null);
    router.refresh();
  };
  return (
    <div className={c.page}>
      {asked && (
        <section className={`${glass} ${c.chat} ${c.asked}`} aria-labelledby="asked">
          <h2 id="asked">
            {parent} to {asked.tutor ?? "the tutor"}
          </h2>
          <ol className={c.thread}>
            {asked.lines.map((l, i) => (
              <li key={l.id} data-about={l.about || undefined}>
                {(i === 0 || dayOf(asked.lines[i - 1].at) !== dayOf(l.at)) && (
                  <time dateTime={l.at}>{dayOf(l.at)}</time>
                )}
                <p className={c.bubble}>
                  {l.kind === "miss_class" && <b>{KIND_LABEL.miss_class}</b>}
                  {l.body}
                </p>
                <small>
                  {l.from === "parent" ? parent : (l.who ?? "Tutor")}, {clock(l.at)}
                </small>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className={`${glass} ${c.chat}`} aria-label={`Conversation with ${parent}`}>
        <header className={c.head}>
          <Avatar name={parent} role="parent" />
          <h2>
            {parent}
            <small>
              {SUPPORT}, about {student}
            </small>
          </h2>
          {(open > 0 || asked || waits) && (
            <button
              type="button"
              className={kit.quiet}
              aria-busy={busy === "handled" || undefined}
              onClick={() => press("handled", () => markHandled(who), done)}
            >
              No reply needed
            </button>
          )}
        </header>
        {messages.length === 0 ? (
          <Empty title="No messages yet">{linked && "Write the first one below."}</Empty>
        ) : (
          /* long ones scroll inside their own box, by keyboard too */
          <ol ref={thread} className={c.thread} data-long tabIndex={0} aria-label="Messages">
            {messages.length >= SHOWN && (
              <li>
                <time>The newest {SHOWN} are shown</time>
              </li>
            )}
            <AnimatePresence initial={false}>
              {messages.map((m, i) => {
                const mine = m.from === "staff";
                const newDay = i === 0 || dayOf(messages[i - 1].createdAt) !== dayOf(m.createdAt);
                return (
                  <motion.li
                    key={m.id}
                    data-mine={mine || undefined}
                    initial={still ? false : { opacity: 0, y: 14, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={still ? STILL : POP}
                  >
                    {newDay && <time dateTime={m.createdAt}>{dayOf(m.createdAt)}</time>}
                    <p className={c.bubble}>
                      {m.kind !== "message" && (
                        <b>
                          {KIND_LABEL[m.kind]}
                          {m.sessionStartsAt
                            ? `, ${dayOf(m.sessionStartsAt)} ${clock(m.sessionStartsAt)}`
                            : ""}
                        </b>
                      )}
                      {m.body}
                    </p>
                    <small>
                      {mine && m.authorName ? `${m.authorName}, ` : ""}
                      {clock(m.createdAt)}
                    </small>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
        )}
        {!linked ? (
          <div className={c.reply}>
            <p>
              {parent} and {student} are no longer linked, so a reply here would not reach {parent}.
            </p>
            {problem && <Say tone="problem">{problem}</Say>}
            {said && <Say tone="done">{said}</Say>}
          </div>
        ) : (
          <form
            className={c.reply}
            onSubmit={(e) => {
              e.preventDefault();
              void press(
                "send",
                () => sendReply({ ...who, body: text, draftId: draft?.id ?? null }),
                () => {
                  replySent();
                  done("Sent. They see it in their portal.");
                }
              );
            }}
          >
            <label className={ui.field}>
              <span>{draft && !typed ? "Suggested reply" : `Your reply to ${parent}`}</span>
              <LongText
                className={ui.textarea}
                rows={Math.min(9, Math.max(3, text.split("\n").length + 1))}
                value={text}
                most={4000}
                onChange={(e) => {
                  setSaid(null);
                  setReply(e.target.value);
                }}
              />
            </label>
            <div className={op.buttons}>
              <button
                className={kit.go}
                disabled={!text.trim() || blanks}
                aria-busy={busy === "send" || undefined}
              >
                Send
              </button>
              {draft && (
                <button
                  type="button"
                  className={kit.quiet}
                  aria-busy={busy === "away" || undefined}
                  onClick={() =>
                    press(
                      "away",
                      () => putDraftAway({ ...who, draftId: draft.id }),
                      (m) => {
                        replySent();
                        done(m);
                      }
                    )
                  }
                >
                  Put the draft away
                </button>
              )}
            </div>
            {problem ? (
              <Say tone="problem">{problem}</Say>
            ) : blanks ? (
              <Say tone="problem">Fill in the parts in square brackets first.</Say>
            ) : said ? (
              <Say tone="done">{said}</Say>
            ) : null}
          </form>
        )}
      </section>

      <div className={c.side}>
        <section className={`${glass} ${c.card}`} aria-label="Who">
          <h2>Family</h2>
          <ul className={op.names} data-one>
            {(
              [
                [who.parentId, parent, "parent"],
                [who.studentId, student, "student"],
              ] as const
            ).map(([id, name, role]) => (
              <li key={id}>
                <Link href={`/admin/people/${id}`}>
                  <Avatar name={name} role={role} />
                  <span>
                    <b>{name}</b>
                    <small>
                      {role === "parent" ? "Parent" : ["Student", plan].filter(Boolean).join(", ")}
                    </small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {read && (
          <section className={`${glass} ${c.card}`} aria-label="In short">
            <h2>In short</h2>
            {read.asking && (
              <p>
                <b>{read.asking}</b>
              </p>
            )}
            <p>{read.summary}</p>
          </section>
        )}
        {assistant && linked && (
          <form
            className={`${glass} ${c.card}`}
            aria-label="Ask for a draft"
            onSubmit={(e) => {
              e.preventDefault();
              void press(
                "draft",
                () => redraft({ ...who, instruction: ask }),
                (m) => {
                  backToDraft();
                  askSent();
                  done(m);
                }
              );
            }}
          >
            <h2>Ask for a draft</h2>
            <label className={ui.field}>
              <span>What it should say</span>
              <LongLine
                className={ui.input}
                value={ask}
                most={2000}
                onChange={(e) => setAsk(e.target.value)}
              />
            </label>
            <div className={op.buttons}>
              <button className={kit.quiet} aria-busy={busy === "draft" || undefined}>
                Write a new draft
              </button>
            </div>
          </form>
        )}
        {drafts.some((d) => d.status !== "drafted") && (
          <details className={`${glass} ${c.card} ${c.log}`}>
            <summary>
              Older drafts <Chevron />
            </summary>
            <ul>
              {drafts
                .filter((d) => d.status !== "drafted")
                .map((d) => (
                  <li key={d.id}>
                    <b>
                      {d.status === "sent"
                        ? `Sent by ${d.by ?? "someone"}${d.edited ? ", edited" : ""}`
                        : "Put away"}
                    </b>
                    <small>{dayOf(d.at)}</small>
                    {d.asked && <small>Asked: {d.asked}</small>}
                    <p>{d.text}</p>
                  </li>
                ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
