"use client";

// A, "Beside": the form on the left, their page on the right, building itself as they answer. For the video the form
// takes more of the screen and the page steps aside; to look it over the page comes forward again.
import { Adult, Pill, ResumeUpload, ScoreUpload, Subjects } from "./Fields";
import Later from "./Later";
import TutorPage from "./PagePieces";
import Record, { type RecordSet } from "./Record";
import { Back, Go, LookOver, Parts, Sent } from "./shared";
import type { Application } from "./useApplication";
import type { Stage } from "./words";
import { W } from "./words";
import f from "./form.module.css";
import s from "./a.module.css";

export interface VersionProps {
  app: Application;
  next: () => void;
  send: () => void;
  record: RecordSet;
  fail: boolean;
  stage: Stage;
  onStage: (s: Stage) => void;
}

export default function VersionA({ app, next, send, record, fail, stage, onStage }: VersionProps) {
  const { at, a } = app;
  const back = (to: Parameters<Application["go"]>[0]) => (
    <button type="button" className={f.quiet} onClick={() => app.go(to)}>
      Back
    </button>
  );
  return (
    <div className={s.a} data-at={at}>
      <div className={`${s.form} ${f.kit}`} key={at}>
        {app.back ? <Back app={app} onGo={app.fresh} /> : null}
        {at === "open" ? (
          <>
            <h1 className={s.hero}>{W.open.title}</h1>
            <p className={s.lede}>{W.open.line}</p>
            <Go label={W.open.go} onClick={next} />
            <Parts />
          </>
        ) : null}
        {at === "you" ? (
          <>
            <h1>{W.you.title}</h1>
            <Pill app={app} k="name" label={W.you.name} />
            <Pill app={app} k="email" label={W.you.email} />
            <Adult app={app} />
            <p className={f.tell} data-phone>
              {W.you.tell}
            </p>
            <div className={f.go}>
              <Go label={W.you.go} onClick={next} />
              {back("open")}
            </div>
          </>
        ) : null}
        {at === "teach" ? (
          <>
            <h1>{W.teach.title}</h1>
            <Subjects app={app} />
            {a.subjects.length ? <p className={f.tell}>{W.teach.tell}</p> : null}
            <ScoreUpload app={app} fail={fail} />
            <ResumeUpload app={app} />
            <div className={f.go}>
              <Go label={W.teach.go} onClick={next} />
              {back("you")}
            </div>
          </>
        ) : null}
        {at === "record" ? (
          <>
            <h1>{W.record.title}</h1>
            <Record app={app} set={record} onUsed={() => app.go("review")} />
            <div className={f.go}>{back("teach")}</div>
          </>
        ) : null}
        {at === "review" ? (
          <>
            <h1>{W.review.title}</h1>
            <LookOver app={app} />
            <p className={f.line}>{W.review.preview}</p>
            <div className={f.go}>
              <Go label={W.review.go} onClick={send} />
            </div>
          </>
        ) : null}
        {at === "sent" ? <Sent app={app} /> : null}
        {at === "later" ? <Later stage={stage} onStage={onStage} /> : null}
      </div>
      {at === "sent" ? null : (
        <div className={s.side}>
          <TutorPage a={a} />
        </div>
      )}
    </div>
  );
}
