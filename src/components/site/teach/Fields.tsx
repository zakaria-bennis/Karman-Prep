"use client";

// What is filled in: pills whose names rise, one tick, and the two files (the drop-downs are in Drop.tsx).
// They stand in the scene itself, with nothing round them. A file goes to private storage as soon as it is chosen.
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/site/parts";
import type { Field, FieldKey } from "@/lib/apply/ask";
import { MOST_BYTES, type Key } from "@/lib/apply/rules";
import type { Application } from "./useApplication";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import s from "./form.module.css";

export function Problem({ app, k }: { app: Application; k: Key }) {
  const text = app.problems[k];
  return text ? (
    <p className={s.problem} id={`ta-${k}-msg`} role="alert">
      <Icon name="alert" />
      <span>{text}</span>
    </p>
  ) : null;
}

/** A typed answer: one line whose name rises. */
export function Typed({ app, f }: { app: Application; f: Extract<Field, { kind: "text" }> }) {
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
  return (
    <div className={s.field} data-half={f.half || undefined}>
      <label className="rs-pill" data-filled={v ? "" : undefined} data-bad={bad ? "" : undefined}>
        <span>{f.label}</span>
        <input
          {...asked}
          type={f.type ?? "text"}
          inputMode={f.type ?? "text"}
          autoComplete={f.auto}
          autoCapitalize={f.type ? "off" : "words"}
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          maxLength={f.type === "email" ? 254 : f.type === "tel" ? 24 : 60}
          onChange={(e) => app.set(k, e.target.value)}
        />
      </label>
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

/** A picture that only some browsers can read (an iPhone's own kind, on a Mac) becomes one that every browser can. Null
 *  when this one cannot read it either. */
async function asJpeg(file: File): Promise<File | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const to = document.createElement("canvas");
    const k = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight));
    [to.width, to.height] = [img.naturalWidth * k, img.naturalHeight * k];
    to.getContext("2d")!.drawImage(img, 0, 0, to.width, to.height);
    const made = await new Promise<Blob | null>((r) => to.toBlob(r, "image/jpeg", 0.9));
    return made && new File([made], file.name, { type: "image/jpeg" });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
const PLAIN = ["image/jpeg", "image/png", "image/webp"];

/** A file: chosen, or dropped on it. */
export function Upload({ app, k }: { app: Application; k: "score" | "resume" }) {
  const [asking, setAsking] = useState(false);
  const [over, setOver] = useState(false);
  const [seen, setSeen] = useState("");
  const last = useRef<File | null>(null);
  const image = k === "score";
  const sending = asking || app.going[k] !== undefined;
  const name = app.files[k]?.name ?? "";
  useEffect(() => () => void (seen && URL.revokeObjectURL(seen)), [seen]);

  const send = async (chosen: File | undefined | null) => {
    if (!chosen || sending) return;
    last.current = chosen;
    app.say(k, "");
    setAsking(true);
    const pdf = chosen.type === "application/pdf" || /\.pdf$/i.test(chosen.name);
    const file = image
      ? PLAIN.includes(chosen.type)
        ? chosen
        : await asJpeg(chosen)
      : pdf
        ? chosen
        : null;
    const problem = !file
      ? image
        ? W.errors.scoreType
        : W.errors.resumeType
      : file.size > MOST_BYTES[k]
        ? W.errors.size
        : await app.choose(k, file);
    setAsking(false);
    if (problem) return app.say(k, problem);
    if (image) setSeen(URL.createObjectURL(file!));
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
          void send(e.dataTransfer.files[0]);
        }}
      >
        <input
          id={`ta-${k}`}
          type="file"
          // named one by one, an iPhone turns its own kind of photo into the first of them
          accept={image ? PLAIN.join() : "application/pdf,.pdf"}
          disabled={sending}
          aria-describedby={app.problems[k] ? `ta-${k}-msg` : undefined}
          onChange={(e) => {
            void send(e.target.files?.[0]);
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
            <button type="button" className={s.quiet} onClick={() => void send(last.current)}>
              {W.video.retry}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
