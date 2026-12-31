"use client";

// The pieces that are filled in, shared by both versions: a pill whose name rises, the two subjects, and the two files.
// The score report's place is the guarantee's own upload (ScoreReportUpload.tsx): its look, its states and its words, for
// an image in place of a PDF. Nothing is sent: an upload here is a short wait.
import { useRef, useState } from "react";
import up from "@/components/score-report/upload.module.css";
import { Icon } from "@/components/site/parts";
import type { Application, Key } from "./useApplication";
import { SUBJECTS, W, type Subject } from "./words";
import { fly } from "./fly";
import s from "./form.module.css";

const MAX = 10 * 1024 * 1024;

export function Problem({ app, k }: { app: Application; k: Key }) {
  const text = app.problems[k];
  return text ? (
    <p className={s.problem} id={`ta-${k}-msg`} role="alert">
      <Icon name="alert" />
      <span>{text}</span>
    </p>
  ) : null;
}

export function Pill({ app, k, label }: { app: Application; k: "name" | "email"; label: string }) {
  const v = app.a[k];
  const bad = !!app.problems[k];
  return (
    <div className={s.field}>
      <label className="rs-pill" data-filled={v ? "" : undefined} data-bad={bad ? "" : undefined}>
        <span>{label}</span>
        <input
          id={`ta-${k}`}
          value={v}
          type={k === "email" ? "email" : "text"}
          inputMode={k === "email" ? "email" : "text"}
          autoComplete={k}
          autoCapitalize={k === "email" ? "off" : "words"}
          autoCorrect="off"
          spellCheck={false}
          maxLength={k === "email" ? 254 : 80}
          aria-invalid={bad || undefined}
          aria-describedby={bad ? `ta-${k}-msg` : undefined}
          onChange={(e) => app.set(k, e.target.value)}
          onBlur={() => v && app.check(k)}
        />
      </label>
      <Problem app={app} k={k} />
    </div>
  );
}

export function Adult({ app }: { app: Application }) {
  return (
    <div className={s.field}>
      <label className={s.adult}>
        <input
          id="ta-adult"
          type="checkbox"
          checked={app.a.adult}
          aria-describedby={app.problems.adult ? "ta-adult-msg" : undefined}
          onChange={(e) => app.set("adult", e.target.checked)}
        />
        <i aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M5 12.500l4.200 4.200L19 7" />
          </svg>
        </i>
        <span>{W.you.adult}</span>
      </label>
      <Problem app={app} k="adult" />
    </div>
  );
}

/** Each one that is chosen leaves its button and settles on the page. */
export function Subjects({ app }: { app: Application }) {
  const press = (x: Subject, from: HTMLElement) => {
    const on = app.a.subjects.includes(x);
    app.set("subjects", on ? app.a.subjects.filter((y) => y !== x) : [...app.a.subjects, x]);
    if (!on) fly(from, `[data-land="${x}"]`);
  };
  return (
    <div className={s.field}>
      <div className={s.subjects} role="group" aria-label={W.teach.pick}>
        {SUBJECTS.map((x, i) => (
          <button
            key={x}
            type="button"
            id={i ? undefined : "ta-subjects"}
            aria-pressed={app.a.subjects.includes(x)}
            data-kind={x === "Math" ? "math" : "rw"}
            onClick={(e) => press(x, e.currentTarget)}
          >
            {x}
          </button>
        ))}
      </div>
      <Problem app={app} k="subjects" />
    </div>
  );
}

/** A file on its way: a short wait here. The first try fails when the page is opened with ?fail=1. */
function useUpload(app: Application, k: "score" | "resume", failFirst: boolean) {
  const [sending, setSending] = useState(false);
  const last = useRef<File | null>(null);
  const fail = useRef(failFirst);
  const send = (file: File | undefined | null) => {
    if (!file || sending) return;
    const right =
      k === "score"
        ? file.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp)$/i.test(file.name)
        : file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!right) return app.say(k, k === "score" ? W.errors.scoreType : W.errors.resumeType);
    if (file.size > MAX) return app.say(k, W.errors.size);
    last.current = file;
    app.say(k, "");
    setSending(true);
    setTimeout(() => {
      setSending(false);
      if (fail.current || !navigator.onLine) {
        fail.current = false;
        return app.say(k, W.errors.failed);
      }
      app.set(k, file.name);
    }, 1100);
  };
  return { sending, send, retry: () => send(last.current) };
}

function Chooser({
  k,
  onFile,
  disabled,
  className,
}: {
  k: "score" | "resume";
  onFile: (f: File | undefined) => void;
  disabled: boolean;
  className: string;
}) {
  return (
    <input
      id={`ta-${k}`}
      type="file"
      accept={k === "score" ? "image/*,.heic,.heif" : "application/pdf,.pdf"}
      className={className}
      disabled={disabled}
      onChange={(e) => {
        onFile(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );
}

export function ScoreUpload({ app, fail }: { app: Application; fail: boolean }) {
  const { sending, send, retry } = useUpload(app, "score", fail);
  const [over, setOver] = useState(false);
  const failed = app.problems.score === W.errors.failed;
  return (
    <div className={`${up.wrap} ${s.upload}`}>
      <label
        className={up.drop}
        data-over={over || undefined}
        data-busy={sending || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          send(e.dataTransfer.files[0]);
        }}
      >
        <Chooser k="score" onFile={send} disabled={sending} className={up.file} />
        <b className={s.what}>{W.teach.score}</b>
        {sending ? (
          <span className={up.busy} aria-live="polite">
            <span className={up.spin} aria-hidden="true" />
            {W.teach.sending}
          </span>
        ) : app.a.score ? (
          <span className={s.got} role="status">
            <span className={up.received}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12.500l4.200 4.200L19 7" />
              </svg>
              {W.teach.scoreIn}
            </span>
            <span className={s.fileName}>{app.a.score}</span>
            <u>{W.teach.replace}</u>
          </span>
        ) : (
          <>
            <svg className={up.doc} viewBox="0 0 40 48" aria-hidden="true">
              <path d="M8 3h17l9 9v31a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
              <path d="M25 3v9h9" />
              <path className={up.arrow} d="M20 36V21m-6 6l6-6 6 6" />
            </svg>
            <span className={`${up.big} ${s.big}`}>{W.teach.scoreDrop}</span>
            <span className={`${up.pick} ${s.quietPick}`}>{W.teach.scorePick}</span>
          </>
        )}
      </label>
      <p className={up.hint}>{W.teach.scoreHint}</p>
      <div className={s.problemRow}>
        <Problem app={app} k="score" />
        {failed ? (
          <button type="button" className={s.quiet} onClick={retry}>
            Try again
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function ResumeUpload({ app }: { app: Application }) {
  const { sending, send } = useUpload(app, "resume", false);
  return (
    <div className={s.field}>
      <label className={s.resume}>
        <Chooser k="resume" onFile={send} disabled={sending} className={up.file} />
        <span>
          <b>{W.teach.resume}</b>
          {app.a.resume ? <small>{app.a.resume}</small> : null}
        </span>
        <em aria-live="polite">
          {sending ? W.teach.sending : app.a.resume ? W.teach.replace : W.teach.resumePick}
        </em>
      </label>
      <Problem app={app} k="resume" />
    </div>
  );
}
