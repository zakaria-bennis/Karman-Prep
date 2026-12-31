"use client";

// What both versions say at the same moments: the opening's three parts, the list that looks the answers over, and what
// comes after sending.
import { useState, type ReactNode } from "react";
import { Arrow } from "@/components/site/parts";
import { firstOf, type Application, type At } from "./useApplication";
import { W } from "./words";
import { SAMPLE_DAYS } from "./when";
import s from "./form.module.css";

export function Go({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="btn" data-go onClick={onClick}>
      <span className="lb">{label}</span>
      <span className="go">
        <Arrow />
      </span>
    </button>
  );
}

export function Parts() {
  return (
    <dl className={s.parts}>
      {W.open.parts.map(([a, b]) => (
        <div key={a}>
          <dt>{a}</dt>
          <dd>{b}</dd>
        </div>
      ))}
    </dl>
  );
}

export function LookOver({ app }: { app: Application }) {
  const { a } = app;
  const rows: [string, string, At][] = [
    ["Name", a.name, "you"],
    ["Email", a.email, "you"],
    ["Teaches", a.subjects.join(", "), "teach"],
    ["Score report", "In. Only Karman sees it.", "teach"],
    ["Resume", a.resume, "teach"],
    ["Video", "In", "record"],
  ];
  return (
    <dl className={s.look}>
      {rows.map(([k, v, to]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
          <button
            type="button"
            className={s.quiet}
            onClick={() => app.go(to)}
            aria-label={`${W.review.change} ${k}`}
          >
            {W.review.change}
          </button>
        </div>
      ))}
    </dl>
  );
}

export function Sent({ app, children }: { app: Application; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const link = "karmanprep.com/teach/w7k2";
  return (
    <div className={s.sent}>
      <h1>{W.sent.title(firstOf(app.a.name))}</h1>
      <p className={s.line}>{W.sent.day(SAMPLE_DAYS.hear)}</p>
      <div className={s.link}>
        <span>
          <small>{W.sent.link}</small>
          <b>{link}</b>
        </span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(`https://${link}`).catch(() => {});
            setCopied(true);
          }}
        >
          {copied ? W.sent.copied : W.sent.copy}
        </button>
      </div>
      <p className={s.line}>{W.sent.mailed(app.a.email)}</p>
      <Go label={W.sent.go} onClick={() => app.go("later")} />
      {children}
    </div>
  );
}

export function Back({ app, onGo }: { app: Application; onGo: () => void }) {
  return (
    <div className={s.back} role="status">
      <p>
        <b>{W.back.title(firstOf(app.a.name))}</b> {W.back.line}
      </p>
      <button type="button" className={s.quiet} onClick={onGo}>
        {W.back.fresh}
      </button>
    </div>
  );
}
