"use client";

// The status page's two lower tiles (founder, 2026-11-30):
//   Homework       chosen for the tutor from today's session and the student's last 7 days
//                  (src/lib/tutor-portal/homework-rec.ts), each with its reason; Confirm sets it,
//                  Change opens the choice; the status's homework sentence always names the
//                  picks. "Always assign after each session" skips the Confirm: the picks are
//                  set as the status goes out (StatusPage).
//   Session notes  one box: drop Zoom's transcript file (.vtt) or any notetaker's, or paste notes;
//                  kept word for word with who said what. Fetched on its own from the tutor's own
//                  Zoom once connected. Private to the tutor and admins.
import { useState } from "react";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { StatusDraft } from "@/lib/tutor-portal/status-server";
import { ping } from "@/app/dashboard/student/_portal/sound";
import { actionAssign } from "./actions";
import { actionAutoHomework } from "./plan-actions";
import { actionFetchTranscript, actionSaveTranscript } from "./status-actions";
import t from "./tutor.module.css";

const ID_OF = new Map(SKILLS72.map((s) => [s.name, s.id]));
export const inAWeek = () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
export const skillIds = (skills: Iterable<string>) =>
  [...skills].map((s) => ID_OF.get(s)).filter((x): x is string => !!x);

const SOURCE: Record<string, string> = {
  zoom: "Zoom",
  fireflies: "Fireflies",
  upload: "your file",
  paste: "your notes",
};

const words = (n: number) => ["no", "one", "two", "three"][n] ?? String(n);

export function HomeworkTile({
  draft,
  readOnly,
  onPicks,
}: {
  draft: StatusDraft;
  readOnly: boolean;
  /** The picks changed: the status's homework sentence follows them. */
  onPicks: (skills: string[]) => void;
}) {
  const [changing, setChanging] = useState(false);
  const [picked, setPicked] = useState(() => new Set(draft.picks.map((p) => p.skill)));
  const [auto, setAuto] = useState(draft.autoHomework);
  const [set, setSet] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const shown = changing ? [...draft.picks, ...draft.others] : draft.picks;
  const flip = (skill: string) => {
    const next = new Set(picked);
    if (next.has(skill)) next.delete(skill);
    else next.add(skill);
    setPicked(next);
    onPicks(shown.map((p) => p.skill).filter((s) => next.has(s)));
  };

  return (
    <section className={t.glass} aria-labelledby="rec">
      <h2 id="rec">Homework</h2>
      {shown.length === 0 ? (
        <p className={t.mute} style={{ padding: "0 4px" }}>
          Nothing new to set.
          {draft.open > 0 && ` ${draft.first} already has homework on what was taught.`}
        </p>
      ) : (
        <ul className={t.recs}>
          {shown.map((p) => (
            <li key={p.skill}>
              <label>
                {changing && (
                  <input
                    type="checkbox"
                    checked={picked.has(p.skill)}
                    disabled={readOnly || set}
                    onChange={() => flip(p.skill)}
                  />
                )}
                <span>
                  <b>{p.skill}</b>
                  <span>{p.why}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {draft.overdue > 0 && (
        <p className={t.mute} style={{ padding: "0 4px" }}>
          {draft.overdue === 1 ? "One set is" : `${draft.overdue} sets are`} overdue, so this adds{" "}
          {words(Math.min(draft.picks.length, 3))}.
        </p>
      )}
      {shown.length > 0 && !auto && (
        <div className={t.actions}>
          <button
            type="button"
            className={t.go}
            disabled={readOnly || set || picked.size === 0}
            onClick={async () => {
              const r = await actionAssign({
                studentClerkId: draft.studentClerkId,
                skillIds: skillIds(picked),
                dueOn: inAWeek(),
              });
              if (r.ok) {
                ping();
                setSet(true);
                setChanging(false);
              }
              setMsg(r.ok ? "Set, due in a week." : r.error);
            }}
          >
            {set ? "Set" : "Confirm"}
          </button>
          {!set && !changing && draft.others.length + draft.picks.length > 0 && (
            <button
              type="button"
              className={t.plain}
              disabled={readOnly}
              onClick={() => setChanging(true)}
            >
              Change
            </button>
          )}
        </div>
      )}
      {auto && shown.length > 0 && (
        <p className={t.mute} style={{ padding: "0 4px" }}>
          Set on its own when the status goes out.
        </p>
      )}
      <label className={t.toggle}>
        <input
          type="checkbox"
          checked={auto}
          disabled={readOnly || set}
          onChange={async (e) => {
            const on = e.target.checked;
            setAuto(on);
            const r = await actionAutoHomework({ studentClerkId: draft.studentClerkId, on });
            if (!r.ok) {
              setAuto(!on);
              setMsg(r.error);
            }
          }}
        />
        Always assign after each session with {draft.first}
      </label>
      {msg && (
        <p className={t.mute} role="status">
          {msg}
        </p>
      )}
    </section>
  );
}

export function NotesTile({
  draft,
  readOnly,
  onSaved,
}: {
  draft: StatusDraft;
  readOnly: boolean;
  onSaved: () => void;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const done = (r: { ok: boolean; error?: string }, good: string) => {
    setBusy(false);
    setMsg(r.ok ? good : (r.error ?? "That didn't work."));
    if (r.ok) {
      setBody("");
      onSaved();
    }
  };
  const takeFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 400_000) return setMsg("That file is too big. Paste the part you need.");
    setBusy(true);
    done(
      await actionSaveTranscript({
        bookingId: draft.bookingId,
        body: await file.text(),
        source: "upload",
      }),
      "Added. The status uses it now."
    );
  };
  const notes = draft.notes;

  return (
    <section className={`${t.glass} ${t.wide}`} aria-labelledby="snotes">
      <h2 id="snotes">
        Session notes
        <small>Only you see these</small>
      </h2>
      {notes && (
        <details className={t.transcript}>
          <summary>
            From {SOURCE[notes.source] ?? "your notes"}: {notes.lines}{" "}
            {notes.lines === 1 ? "line" : "lines"}
            {notes.speakers.length > 0 && `, ${notes.speakers.join(" and ")}`}
          </summary>
          <pre>{notes.body}</pre>
        </details>
      )}
      <label className={t.field}>
        {notes ? "Replace with" : "Transcript or notes"}
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (!readOnly) takeFile(e.dataTransfer.files[0]);
          }}
          data-over={over || undefined}
          placeholder="Drop Zoom's transcript file here, or paste notes from any notetaker."
          disabled={readOnly || busy}
          rows={4}
        />
      </label>
      <div className={t.actions}>
        <button
          type="button"
          className={t.go}
          disabled={readOnly || busy || body.trim().length < 20}
          onClick={async () => {
            setBusy(true);
            done(
              await actionSaveTranscript({ bookingId: draft.bookingId, body, source: "paste" }),
              "Added. The status uses it now."
            );
          }}
        >
          Use these notes
        </button>
        <label className={t.soft} aria-disabled={readOnly}>
          Upload a file
          <input
            type="file"
            accept=".vtt,.txt,.srt,.md,text/plain,text/vtt"
            hidden
            disabled={readOnly}
            onChange={(e) => takeFile(e.target.files?.[0])}
          />
        </label>
        {(["zoom", "fireflies"] as const)
          .filter((from) => draft[from])
          .map((from) => (
            <button
              key={from}
              type="button"
              className={t.plain}
              disabled={readOnly || busy}
              onClick={async () => {
                setBusy(true);
                done(
                  await actionFetchTranscript({ bookingId: draft.bookingId, from }),
                  `Fetched from ${SOURCE[from]}.`
                );
              }}
            >
              Get it from {SOURCE[from]}
            </button>
          ))}
        {!draft.zoom && (
          <a className={t.plain} href="/tutor?page=account&linked=x&guide=1">
            Get transcripts from Zoom on their own
          </a>
        )}
      </div>
      {msg && (
        <p className={t.mute} role="status">
          {msg}
        </p>
      )}
    </section>
  );
}
