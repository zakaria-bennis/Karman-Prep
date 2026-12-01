"use client";
/*
 * Assign, in three taps: what (the suggested skill comes first), which, and when it is due. The
 * classes it goes to are already picked (the class open, or each of the teacher's classes from
 * Homework), and a teacher with several classes can send one piece of work to all of them at once.
 */
import { useMemo, useState } from "react";
import { assignWork } from "../actions";
import Sheet from "./Sheet";
import { celebrate } from "./Celebrate";
import { useAct } from "./useAct";
import { GO } from "./btn";
import s from "./school.module.css";
import a from "./assign.module.css";

export interface AssignClass {
  id: string;
  name: string;
  suggestion: { skillId: string; name: string; why: string } | null;
}

export interface DomainList {
  id: string;
  label: string;
  skills: { id: string; name: string }[];
}

type Kind = "suggested" | "skill_practice" | "domain_quiz" | "full_length_test";

/** YYYY-MM-DD for a local date. */
const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function dueChoices(now = new Date()) {
  const add = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
  // the coming Friday, a full day away at least
  const toFri = (5 - now.getDay() + 7) % 7 || 7;
  return [
    { label: "Tomorrow", value: ymd(add(1)) },
    {
      label: toFri <= 1 ? "Next Friday" : "Friday",
      value: ymd(add(toFri <= 1 ? toFri + 7 : toFri)),
    },
    { label: "In a week", value: ymd(add(7)) },
    { label: "In two weeks", value: ymd(add(14)) },
  ];
}

export default function AssignSheet({
  open,
  onClose,
  classes,
  domains,
  picked,
  examNote,
  preset,
}: {
  open: boolean;
  onClose: () => void;
  classes: AssignClass[];
  domains: DomainList[];
  /** Classes picked when it opens. */
  picked: string[];
  /** A line about full-length tests (the seat's exam limit), or null. */
  examNote: string | null;
  /** Opens on one skill (from a stuck student or the skill map). */
  preset?: { skillId: string; name: string } | null;
}) {
  const { run, pending } = useAct();
  const one = classes.find((c) => c.id === picked[0] && picked.length === 1);
  const suggested = preset
    ? { skillId: preset.skillId, name: preset.name, why: "" }
    : (one?.suggestion ?? null);
  const [kind, setKind] = useState<Kind>(suggested ? "suggested" : "skill_practice");
  const [skill, setSkill] = useState<string | null>(null);
  const [domain, setDomain] = useState<string | null>(null);
  const [find, setFind] = useState("");
  const choices = useMemo(() => dueChoices(), []);
  const [dueOn, setDueOn] = useState(choices[2].value);
  const [to, setTo] = useState<string[]>(picked);

  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    return domains
      .map((d) => ({
        ...d,
        skills: q
          ? d.skills.filter(
              (k) => k.name.toLowerCase().includes(q) || d.label.toLowerCase().includes(q)
            )
          : d.skills,
      }))
      .filter((d) => d.skills.length);
  }, [domains, find]);

  const target =
    kind === "suggested"
      ? (suggested?.skillId ?? null)
      : kind === "skill_practice"
        ? skill
        : kind === "domain_quiz"
          ? domain
          : null;
  const ready = to.length > 0 && (kind === "full_length_test" || target !== null) && dueOn;

  const submit = () =>
    run(
      () =>
        assignWork({
          classIds: to,
          kind: kind === "suggested" ? "skill_practice" : kind,
          targetId: target,
          dueOn,
        }),
      (r) => {
        if (!r.ok) return;
        celebrate();
        onClose();
      }
    );

  return (
    <Sheet open={open} onClose={onClose} title="Assign" wide>
      {classes.length > 1 && (
        <fieldset className={a.group}>
          <legend>To</legend>
          <div className={s.chips}>
            {classes.map((c) => {
              const on = to.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={s.chip}
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => setTo(on ? to.filter((x) => x !== c.id) : [...to, c.id])}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <fieldset className={a.group}>
        <legend>What</legend>
        <div className={a.kinds} role="radiogroup" aria-label="What">
          {suggested && (
            <button
              type="button"
              role="radio"
              aria-checked={kind === "suggested"}
              className={a.kind}
              data-first
              onClick={() => setKind("suggested")}
            >
              <b>{suggested.name}</b>
              <small>{suggested.why || "A practice set on this skill"}</small>
            </button>
          )}
          <button
            type="button"
            role="radio"
            aria-checked={kind === "skill_practice"}
            className={a.kind}
            data-first={!suggested || undefined}
            onClick={() => setKind("skill_practice")}
          >
            <b>A skill</b>
            <small>A practice set on one of the 72</small>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={kind === "domain_quiz"}
            className={a.kind}
            onClick={() => setKind("domain_quiz")}
          >
            <b>Domain quiz</b>
            <small>About 12 questions across a Domain</small>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={kind === "full_length_test"}
            className={a.kind}
            onClick={() => setKind("full_length_test")}
          >
            <b>Full-length test</b>
            <small>{examNote ?? "Their next practice SAT"}</small>
          </button>
        </div>
      </fieldset>

      {kind === "skill_practice" && (
        <fieldset className={a.group}>
          <legend>Which skill</legend>
          <input
            className={s.input}
            type="search"
            placeholder="Find a skill"
            aria-label="Find a skill"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          <div className={a.skills}>
            {shown.map((d) => (
              <div key={d.id} className={a.domain}>
                <h3>{d.label}</h3>
                <div className={s.chips}>
                  {d.skills.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      className={s.chip}
                      aria-pressed={skill === k.id}
                      onClick={() => setSkill(k.id)}
                    >
                      {k.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {!shown.length && <p className={s.note}>No skill has that name.</p>}
          </div>
        </fieldset>
      )}

      {kind === "domain_quiz" && (
        <fieldset className={a.group}>
          <legend>Which Domain</legend>
          <div className={s.chips}>
            {domains.map((d) => (
              <button
                key={d.id}
                type="button"
                className={s.chip}
                aria-pressed={domain === d.id}
                onClick={() => setDomain(d.id)}
              >
                {d.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className={a.group}>
        <legend>Due</legend>
        <div className={s.chips}>
          {choices.map((c) => (
            <button
              key={c.label}
              type="button"
              className={s.chip}
              aria-pressed={dueOn === c.value}
              onClick={() => setDueOn(c.value)}
            >
              {c.label}
            </button>
          ))}
          <label className={a.date}>
            <span className={a.hidden}>Another day</span>
            <input
              type="date"
              className={s.input}
              value={dueOn}
              min={ymd(new Date())}
              onChange={(e) => e.target.value && setDueOn(e.target.value)}
            />
          </label>
        </div>
      </fieldset>

      <div className={a.foot}>
        <button type="button" className={GO} disabled={!ready || pending} onClick={submit}>
          {pending ? "Assigning" : to.length ? "Assign" : "Pick a class"}
        </button>
      </div>
    </Sheet>
  );
}
