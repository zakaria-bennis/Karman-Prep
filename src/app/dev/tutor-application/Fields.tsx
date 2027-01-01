"use client";

// What is filled in: pills whose names rise, answers to tap, one tick, and the two files. They stand in the scene itself, with nothing
// round them. Nothing is sent: an upload here is a short wait.
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/site/parts";
import type { Field, FieldKey } from "./ask";
import type { Application, Key } from "./useApplication";
import { W } from "./words";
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

/** A typed answer: one line whose name rises, or a few lines for a written one. */
export function Typed({
  app,
  f,
}: {
  app: Application;
  f: Extract<Field, { kind: "text" | "long" }>;
}) {
  const k = f.k as FieldKey;
  const v = (app.a[k] as string | undefined) ?? "";
  const bad = !!app.problems[k];
  const asked = {
    id: `ta-${k}`,
    value: v,
    "aria-invalid": bad || undefined,
    "aria-describedby": bad ? `ta-${k}-msg` : undefined,
    onBlur: () => {
      if (v) app.check(k);
    },
  };
  const name = (
    <>
      {f.label}
      {f.optional ? <em> ({W.form.optional})</em> : null}
    </>
  );
  if (f.kind === "long")
    return (
      <div className={s.field}>
        <label className={s.long}>
          <span>{name}</span>
          <textarea
            {...asked}
            rows={5}
            maxLength={1500}
            placeholder={W.form.hint}
            onChange={(e) => app.set(k, e.target.value)}
          />
        </label>
        <Problem app={app} k={k} />
      </div>
    );
  return (
    <div className={s.field} data-half={f.half || undefined}>
      <label className="rs-pill" data-filled={v ? "" : undefined} data-bad={bad ? "" : undefined}>
        <span>{name}</span>
        <input
          {...asked}
          type={f.type ?? "text"}
          inputMode={f.type ?? "text"}
          autoComplete={f.auto}
          autoCapitalize={f.type ? "off" : "words"}
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          maxLength={120}
          onChange={(e) => app.set(k, e.target.value)}
        />
      </label>
      <Problem app={app} k={k} />
    </div>
  );
}

/** Answers to tap: one of them, or as many as are true. */
export function Taps({
  app,
  f,
}: {
  app: Application;
  f: Extract<Field, { kind: "one" | "many" }>;
}) {
  const k = f.k as FieldKey;
  const v = app.a[k];
  const many = f.kind === "many";
  const on = (x: string) => (many ? !!v?.includes(x) : v === x);
  const press = (x: string) => {
    if (!many) return app.set(k, f.optional && v === x ? "" : x);
    const was = (v as readonly string[] | undefined) ?? [];
    // kept in the order they are listed, whatever order they are tapped in
    app.set(
      k,
      f.of.filter((o) => (o === x ? !was.includes(o) : was.includes(o)))
    );
  };
  return (
    <div className={s.field}>
      <div
        className={s.taps}
        id={`ta-${k}`}
        tabIndex={-1}
        role="group"
        aria-labelledby={`ta-${k}-name`}
        aria-describedby={app.problems[k] ? `ta-${k}-msg` : undefined}
      >
        <p id={`ta-${k}-name`}>
          {f.label}
          {f.optional ? <em> ({W.form.optional})</em> : null}
          {many ? <em> (all that fit)</em> : null}
        </p>
        <div data-many={f.of.length} data-wide={f.wide || undefined}>
          {f.of.map((x) => (
            <button key={x} type="button" aria-pressed={on(x)} onClick={() => press(x)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      <Problem app={app} k={k} />
    </div>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.500l4.200 4.200L19 7" />
  </svg>
);

export function Adult({ app }: { app: Application }) {
  return (
    <div className={s.field}>
      <label className={s.adult}>
        <input
          id="ta-adult"
          type="checkbox"
          checked={!!app.a.adult}
          aria-describedby={app.problems.adult ? "ta-adult-msg" : undefined}
          onChange={(e) => app.set("adult", e.target.checked)}
        />
        <i aria-hidden="true">
          <Tick />
        </i>
        <span>{W.form.adult}</span>
      </label>
      <Problem app={app} k="adult" />
    </div>
  );
}

/** A file: chosen, or dropped on it. The first try fails when the page is opened with ?fail=1. */
export function Upload({
  app,
  k,
  fail = false,
}: {
  app: Application;
  k: "score" | "resume";
  fail?: boolean;
}) {
  const [sending, setSending] = useState(false);
  const [over, setOver] = useState(false);
  const [seen, setSeen] = useState("");
  const last = useRef<File | null>(null);
  const failing = useRef(fail);
  const image = k === "score";
  const name = app.a[k] ?? "";
  useEffect(() => () => void (seen && URL.revokeObjectURL(seen)), [seen]);

  const send = (file: File | undefined | null) => {
    if (!file || sending) return;
    const right = image
      ? file.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp)$/i.test(file.name)
      : file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (!right) return app.say(k, image ? W.errors.scoreType : W.errors.resumeType);
    if (file.size > MAX) return app.say(k, W.errors.size);
    last.current = file;
    app.say(k, "");
    setSending(true);
    setTimeout(() => {
      setSending(false);
      if (failing.current || !navigator.onLine) {
        failing.current = false;
        return app.say(k, W.errors.failed);
      }
      if (image) setSeen(URL.createObjectURL(file));
      app.set(k, file.name);
    }, 1100);
  };
  return (
    <div className={s.field}>
      <label
        className={s.upload}
        data-over={over || undefined}
        data-in={name ? "" : undefined}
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
        <input
          id={`ta-${k}`}
          type="file"
          accept={image ? "image/*,.heic,.heif" : "application/pdf,.pdf"}
          disabled={sending}
          aria-describedby={app.problems[k] ? `ta-${k}-msg` : undefined}
          onChange={(e) => {
            send(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <span className={s.mark} aria-hidden="true">
          {sending ? (
            <i className={s.spin} />
          ) : name && seen ? (
            // eslint-disable-next-line @next/next/no-img-element -- their own file, from this browser's memory
            <img src={seen} alt="" onError={() => setSeen("")} />
          ) : name ? (
            <Tick />
          ) : (
            <svg viewBox="0 0 24 24">
              <path d="M12 16V5m-4.500 4.500L12 5l4.500 4.500M5 15v3.500A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500V15" />
            </svg>
          )}
        </span>
        <span className={s.what}>
          <b>{image ? W.files.score : W.files.resume}</b>
          <small aria-live="polite">
            {sending ? W.files.sending : name || (image ? W.files.scoreHint : W.files.resumeHint)}
          </small>
        </span>
        {name && !sending ? <u>{W.files.replace}</u> : null}
      </label>
      {app.problems[k] ? (
        <div className={s.again}>
          <Problem app={app} k={k} />
          {app.problems[k] === W.errors.failed ? (
            <button type="button" className={s.quiet} onClick={() => send(last.current)}>
              {W.video.retry}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
