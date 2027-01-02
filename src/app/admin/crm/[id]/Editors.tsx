"use client";

// What he can change on a contact: the stage, notes, what to do next, tags, and whose they are. Each is
// saved the moment it is pressed; what went wrong is said beside it.
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { Pill, kit } from "@/components/portal-kit/kit";
import { dayLabel } from "@/lib/admin/crm/format";
import { STAGES, STAGE_HINT, STAGE_LABEL, type Stage } from "@/lib/admin/crm/types";
import { useStill } from "@/lib/painting/useStill";
import { Confirm } from "../../_portal/client";
import { op, usePress, useSwitches } from "../../_portal/opens";
import ui from "../../_portal/admin.module.css";
import {
  crmAddNote,
  crmAddTag,
  crmAddTask,
  crmDeleteNote,
  crmRemoveTag,
  crmSetOwner,
  crmSetStage,
  crmSetTaskDone,
  type CrmResult,
} from "../actions";
import c from "./contact.module.css";
import { LongLine, LongText, tooLong } from "../../_portal/long";
import { useDraft, useFormDraft } from "../../_portal/draft";
import { useChosenInSight } from "../../_portal/Seg";

/** Saves, then reads the page again. What was done, when `said` names it, or what went wrong comes back as words. */
function useSave() {
  const router = useRouter();
  const { busy, problem, press } = usePress();
  const [done, setDone] = useState<string | null>(null);
  const save = (
    name: string,
    work: () => Promise<CrmResult>,
    then?: () => void,
    said: string | null = null
  ) => {
    setDone(null);
    return press(name, work, () => {
      then?.();
      setDone(said);
      router.refresh();
    });
  };
  return { busy, problem, done, save };
}
const Done = ({ children }: { children: string | null }) =>
  children ? <Say tone="done">{children}</Say> : null;
const Problem = ({ children }: { children: string | null }) =>
  children ? <Say tone="problem">{children}</Say> : null;

export function StagePicker({
  contactKey,
  stage,
  derived,
}: {
  contactKey: string;
  stage: Stage;
  derived: Stage;
}) {
  const still = useStill();
  const [shown, setShown] = useState(stage);
  const { busy, problem, done, save } = useSave();
  const strip = useChosenInSight<HTMLDivElement>();
  useEffect(() => setShown(stage), [stage]);
  const pick = (s: Stage) => {
    // one at a time: a stage shown and not sent would be a stage he believes he set
    if (s === shown || busy) return;
    const before = shown;
    setShown(s);
    void save(
      "stage",
      async () => {
        // the stage his payments already say is no choice of his: it goes back to following them
        const r = await crmSetStage({ key: contactKey, stage: s === derived ? null : s });
        if (!r.ok) setShown(before);
        return r;
      },
      undefined,
      `Moved to ${STAGE_LABEL[s]}.`
    );
  };
  return (
    <div className={ui.stack}>
      <div ref={strip} className={`${lib.filter} ${c.stages}`} role="group" aria-label="Stage">
        {STAGES.map((s) => (
          <button key={s} type="button" aria-pressed={shown === s} onClick={() => pick(s)}>
            {shown === s && (
              <motion.span
                layoutId="contact-stage"
                className={lib.lens}
                transition={still ? STILL : SLIDE}
              />
            )}
            <span>{STAGE_LABEL[s]}</span>
          </button>
        ))}
      </div>
      <p>{STAGE_HINT[shown]}</p>
      <Done>{done}</Done>
      <Problem>{problem}</Problem>
    </div>
  );
}

/** As long as the action takes (../schemas.ts). */
const NOTE = 4000;

export function Notes({
  contactKey,
  notes,
}: {
  contactKey: string;
  notes: Array<{ id: string; body: string; when: string; by: string | null }>;
}) {
  const { words: body, change: setBody, reset } = useDraft(`lead-note:${contactKey}`);
  const { busy, problem, save } = useSave();
  return (
    <>
      <form
        className={ui.stack}
        onSubmit={(e) => {
          e.preventDefault();
          void save("note", () => crmAddNote({ key: contactKey, body }), reset);
        }}
      >
        <label className={ui.field}>
          <span>New note</span>
          <LongText
            className={ui.textarea}
            rows={2}
            value={body}
            most={NOTE}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        <div className={op.buttons}>
          <button
            className={kit.quiet}
            disabled={!body.trim() || tooLong(body, NOTE)}
            aria-busy={busy === "note" || undefined}
          >
            Save note
          </button>
        </div>
      </form>
      <Problem>{problem}</Problem>
      {notes.length > 0 && (
        <ul className={c.notes}>
          {notes.map((n) => (
            <li key={n.id}>
              <p>{n.body}</p>
              <span>
                <small>{[n.when, n.by].filter(Boolean).join(", ")}</small>
                <Confirm
                  ends
                  sure="Delete it?"
                  disabled={busy !== null}
                  onConfirm={() =>
                    void save("delete", () => crmDeleteNote({ key: contactKey, id: n.id }))
                  }
                >
                  Delete
                </Confirm>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function FollowUps({
  contactKey,
  tasks,
  today,
}: {
  contactKey: string;
  tasks: Array<{ id: string; title: string; dueOn: string; doneAt: string | null }>;
  today: string;
}) {
  const { form, put, reset } = useFormDraft(`lead-task:${contactKey}`, { title: "", due: today });
  const { title, due } = form;
  // ticked here and not read again yet
  const { at: ticked, problem: notTicked, turn } = useSwitches<boolean>({});
  const router = useRouter();
  const { busy, problem, save } = useSave();
  const isDone = (t: { id: string; doneAt: string | null }) => ticked[t.id] ?? !!t.doneAt;
  const tick = (id: string, done: boolean) =>
    turn(id, done, async () => {
      const r = await crmSetTaskDone({ key: contactKey, id, done });
      if (r.ok) router.refresh();
      return r;
    });
  return (
    <>
      {tasks.length > 0 && (
        <ul className={c.tasks}>
          {tasks.map((t) => {
            const done = isDone(t);
            const late = !done && t.dueOn < today;
            return (
              <li key={t.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  onClick={() => tick(t.id, !done)}
                >
                  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path pathLength={1} d="M7.500 12.300l3 3 6-6.300" />
                  </svg>
                  <span>
                    <b>{t.title}</b>
                    <small>{t.dueOn === today ? "Today" : dayLabel(t.dueOn)}</small>
                  </span>
                  {late && <Pill tone="warn">Late</Pill>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className={ui.stack}
        onSubmit={(e) => {
          e.preventDefault();
          void save("task", () => crmAddTask({ key: contactKey, title, dueOn: due }), reset);
        }}
      >
        <div className={c.add}>
          <label className={ui.field}>
            <span>What to do</span>
            <LongLine
              className={ui.input}
              value={title}
              most={200}
              onChange={(e) => put({ title: e.target.value })}
            />
          </label>
          <label className={ui.field}>
            <span>By</span>
            <input
              className={ui.input}
              type="date"
              value={due}
              required
              onChange={(e) => put({ due: e.target.value })}
            />
          </label>
        </div>
        <div className={op.buttons}>
          <button
            className={kit.quiet}
            disabled={!title.trim() || !due}
            aria-busy={busy === "task" || undefined}
          >
            Add it
          </button>
        </div>
      </form>
      <Problem>{notTicked ?? problem}</Problem>
    </>
  );
}

export function Tags({ contactKey, tags }: { contactKey: string; tags: string[] }) {
  const [tag, setTag] = useState("");
  const { busy, problem, done, save } = useSave();
  return (
    <form
      className={ui.stack}
      onSubmit={(e) => {
        e.preventDefault();
        void save(
          "tag",
          () => crmAddTag({ key: contactKey, tag }),
          () => setTag(""),
          "Tag added."
        );
      }}
    >
      {tags.length > 0 && (
        <ul className={c.tags} aria-label="Tags">
          {tags.map((t) => (
            <li key={t}>
              {t}
              <button
                type="button"
                aria-label={`Take off ${t}`}
                disabled={busy !== null}
                onClick={() =>
                  void save(
                    "untag",
                    () => crmRemoveTag({ key: contactKey, tag: t }),
                    undefined,
                    "Tag taken off."
                  )
                }
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M7 7l10 10M17 7L7 17" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={c.add} data-tag>
        <label className={ui.field}>
          <span>New tag</span>
          {/* no maxLength: it would cut a longer one without a word, and the action says why it is refused */}
          <input className={ui.input} value={tag} onChange={(e) => setTag(e.target.value)} />
        </label>
        <button
          className={kit.quiet}
          disabled={!tag.trim()}
          aria-busy={busy === "tag" || undefined}
        >
          Add
        </button>
      </div>
      <Done>{done}</Done>
      <Problem>{problem}</Problem>
    </form>
  );
}

export function OwnerPicker({
  contactKey,
  owner,
  owners,
}: {
  contactKey: string;
  owner: string | null;
  owners: Array<{ id: string; name: string }>;
}) {
  const id = useId();
  const { busy, problem, done, save } = useSave();
  return (
    <>
      <label className={ui.field} htmlFor={id}>
        <span>Whose</span>
        <select
          id={id}
          className={ui.select}
          defaultValue={owner ?? ""}
          disabled={busy !== null}
          onChange={(e) => {
            const ownerUserId = e.target.value || null;
            const to = owners.find((o) => o.id === ownerUserId)?.name;
            void save(
              "owner",
              () => crmSetOwner({ key: contactKey, ownerUserId }),
              undefined,
              to ? `${to} has it now.` : "Nobody has it now."
            );
          }}
        >
          <option value="">Nobody yet</option>
          {owners.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      <Done>{done}</Done>
      <Problem>{problem}</Problem>
    </>
  );
}
