"use client";

// The status to a student's parents, for an outside tutor (the Tutor affiliate plan; founder,
// 2026-12-22: "streamlining parent communication and statuses"). When the session was and what was
// taught at the left; at the right the words, drafted from both in the founder's format
// (src/lib/tutor-portal/code-status.ts) and edited freely. It leaves from the tutor's own email:
// Karman holds no address for these parents. What was copied or opened is kept in the list below.
import { useEffect, useMemo, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { glass } from "@/components/portal-kit/kit";
import {
  coveredSkills,
  draftCodeStatus,
  LENGTHS,
  offeredSkills,
  type SessionTime,
} from "@/lib/tutor-portal/code-status";
import { mailtoLink } from "@/lib/tutor-portal/status";
import type { StudentView } from "@/lib/tutor-portal/types";
import { SKILLS72 } from "@/lib/skills/ids72";
import { actionKeepCodeStatus } from "./code-status-actions";
import { useTutor } from "./tutorData";
import st from "./statuses.module.css";
import s from "./student.module.css";

/** The most skills one status names. */
const MOST = 3;
const NAMES = SKILLS72.map((k) => k.name);
const two = (n: number) => String(n).padStart(2, "0");

/** The hour just taught: today, starting an hour ago on the hour. */
function justNow(now = new Date()): SessionTime {
  const at = new Date(now.getTime() - 60 * 60_000);
  return {
    day: `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`,
    time: `${two(at.getHours())}:00`,
    minutes: 60,
  };
}

export function CodeStatus({ v, onKept }: { v: StudentView; onKept: () => void }) {
  const { name, readOnly } = useTutor();
  const [at, setAt] = useState(justNow);
  const [taught, setTaught] = useState<string[]>(() => coveredSkills(v).slice(0, MOST));
  /** The tutor's own words, once they have typed. Until then the draft follows the choices. */
  const [own, setOwn] = useState<string | null>(null);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  /** Skills typed in, beside the ones offered. */
  const [added, setAdded] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const offered = [...new Set([...offeredSkills(v), ...taught, ...added])];
  const full = taught.length >= MOST;
  const type = (word: string) => {
    const name = NAMES.find((n) => n.toLowerCase() === word.trim().toLowerCase());
    if (!name) return setTyped(word);
    setTyped("");
    setAdded((was) => [...was, name]);
    setTaught((was) => (was.includes(name) ? was : [...was, name]));
  };
  const draft = useMemo(
    () => draftCodeStatus(v, at, taught, name, Intl.DateTimeFormat().resolvedOptions().timeZone),
    [v, at, taught, name]
  );
  const text = own ?? draft?.text ?? "";
  useEffect(() => setSaid(null), [text]);

  const keep = async (done: string) => {
    const r = await actionKeepCodeStatus({ studentClerkId: v.clerkId, text }).catch(() => null);
    if (!r?.ok)
      return setSaid({ tone: "problem", text: r?.error ?? "It wasn't kept here. Try again." });
    setSaid({ tone: "done", text: done });
    onKept();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return setSaid({ tone: "problem", text: "Copying was blocked. Select the words instead." });
    }
    await keep("Copied, and kept below.");
  };
  const ready = !!draft && text.trim().length > 0 && !readOnly;

  return (
    <section className={`${glass} ${s.panel}`} aria-labelledby="write">
      <header>
        <h2 id="write">Write to {v.first}&apos;s parents</h2>
      </header>
      <div className={st.write}>
        <div>
          <div className={st.when}>
            <label>
              Day
              <input
                type="date"
                value={at.day}
                onChange={(e) => setAt({ ...at, day: e.target.value })}
              />
            </label>
            <label>
              Started
              <input
                type="time"
                value={at.time}
                onChange={(e) => setAt({ ...at, time: e.target.value })}
              />
            </label>
            <label>
              Length
              <select
                value={at.minutes}
                onChange={(e) => setAt({ ...at, minutes: Number(e.target.value) })}
              >
                {LENGTHS.map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={st.part}>
            <h3>What you taught</h3>
            {offered.length > 0 && (
              <div className={st.via} role="group" aria-label="What you taught">
                {offered.map((skill) => {
                  const on = taught.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      aria-pressed={on}
                      disabled={own !== null || (!on && full)}
                      onClick={() =>
                        setTaught(on ? taught.filter((x) => x !== skill) : [...taught, skill])
                      }
                    >
                      {skill}
                    </button>
                  );
                })}
              </div>
            )}
            {own === null && !full && (
              <>
                <input
                  className={st.skill}
                  list="taught-skills"
                  value={typed}
                  aria-label="Add a skill you taught"
                  placeholder={offered.length > 0 ? "Add another skill" : "Type a skill"}
                  onChange={(e) => type(e.target.value)}
                />
                <datalist id="taught-skills">
                  {NAMES.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </>
            )}
          </div>
          {own !== null && (
            <button type="button" className={kit.quiet} onClick={() => setOwn(null)}>
              Start again from the draft
            </button>
          )}
        </div>
        <div>
          <textarea
            className={st.words}
            value={text}
            aria-label="Status"
            maxLength={3800}
            readOnly={readOnly}
            onChange={(e) => setOwn(e.target.value)}
          />
          {said && <Say tone={said.tone}>{said.text}</Say>}
          <div className={s.go}>
            {ready ? (
              <a
                className={kit.go}
                href={mailtoLink([], { subject: draft.subject, text })}
                onClick={() => void keep("Opened in your email, and kept below.")}
              >
                Open in my email
              </a>
            ) : (
              <button type="button" className={kit.go} disabled>
                Open in my email
              </button>
            )}
            <button
              type="button"
              className={kit.quiet}
              disabled={!ready}
              onClick={() => void copy()}
            >
              Copy it
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
