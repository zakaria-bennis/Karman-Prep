"use client";

// B, "On the page": there is no form. The page is the whole screen and each part of it is filled in where it will stay:
// the name is typed as the page's own headline, the subjects are pressed onto the lesson, the video is recorded in its
// frame. The part being filled in is large; when it is done it shrinks to its place and the next one opens.
import { Adult, Pill, Problem, ResumeUpload, ScoreUpload, Subjects } from "./Fields";
import Later from "./Later";
import { Banner, LessonPane, PayPane, Pills, ResumePane, VideoPane, Written } from "./PagePieces";
import t from "@/app/tutor/_portal/today.module.css";
import { glass } from "@/components/portal-kit/kit";
import Record from "./Record";
import { Back, Go, Parts, Sent } from "./shared";
import type { VersionProps } from "./VersionA";
import { W } from "./words";
import f from "./form.module.css";
import p from "./page.module.css";
import s from "./b.module.css";

const LAST = { you: "open", teach: "you", record: "teach" } as const;

export default function VersionB({ app, next, send, record, fail, stage, onStage }: VersionProps) {
  const { at, a } = app;
  if (at === "sent" || at === "later")
    return (
      <div className={`${s.after} ${f.kit}`} data-at={at}>
        {at === "later" ? (
          <div className={`${s.over} ${t.today}`}>
            <Banner a={a}>
              <div className={p.words}>
                <h2>
                  <Written text={a.name} empty={W.you.nameOnPage} />
                </h2>
                <Pills a={a} />
              </div>
            </Banner>
          </div>
        ) : null}
        {at === "sent" ? <Sent app={app} /> : <Later stage={stage} onStage={onStage} />}
      </div>
    );
  const change = (to: "you" | "teach" | "record") =>
    at === "review" ? (
      <button type="button" className={`${f.quiet} ${s.change}`} onClick={() => app.go(to)}>
        {W.review.change}
      </button>
    ) : null;
  const long = a.name.length > 24 ? "" : undefined;
  return (
    <div className={`${s.b} ${f.kit}`} data-at={at}>
      <div className={`${s.page} ${p.page} ${t.today}`} data-page>
        <div className={s.part} data-part="banner">
          <Banner a={a}>
            {at === "open" ? (
              <div className={s.open} key="open">
                <h1>{W.open.title}</h1>
                <p>{W.open.line}</p>
                <Go label={W.open.go} onClick={next} />
                <Parts />
              </div>
            ) : at === "you" ? (
              <div className={s.you} key="you">
                {app.back ? <Back app={app} onGo={app.fresh} /> : null}
                <h1 className={p.sr}>{W.you.title}</h1>
                <label className={s.nameIn} data-long={long}>
                  <span className={p.sr}>{W.you.name}</span>
                  {/* the letters are written under the field, which shows only its caret */}
                  <span className={s.ink} aria-hidden="true">
                    <Written text={a.name} empty={W.you.nameOnPage} />
                  </span>
                  <textarea
                    id="ta-name"
                    rows={1}
                    value={a.name}
                    autoComplete="name"
                    autoCapitalize="words"
                    spellCheck={false}
                    maxLength={80}
                    aria-invalid={!!app.problems.name || undefined}
                    aria-describedby={app.problems.name ? "ta-name-msg" : undefined}
                    onChange={(e) => app.set("name", e.target.value.replace(/\n/g, ""))}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      document.getElementById("ta-email")?.focus();
                    }}
                  />
                </label>
                <Problem app={app} k="name" />
                <div className={s.under}>
                  <Pill app={app} k="email" label={W.you.email} />
                  <Adult app={app} />
                </div>
              </div>
            ) : (
              <div className={p.words} key="done">
                <h2>
                  <Written text={a.name} empty={W.you.nameOnPage} />
                </h2>
                <p>{W.page.role}</p>
                <Pills a={a} />
                {change("you")}
              </div>
            )}
          </Banner>
        </div>
        <div className={s.part} data-part="video">
          {at === "record" ? (
            <section className={`${glass} ${s.big}`}>
              <h1>{W.record.title}</h1>
              <Record app={app} set={record} onUsed={() => app.go("review")} />
            </section>
          ) : (
            <VideoPane a={a} corner={change("record")} />
          )}
        </div>
        <div className={s.part} data-part="lesson">
          {at === "teach" ? (
            <div className={s.pick}>
              <h1>{W.teach.title}</h1>
              <Subjects app={app} />
              {a.subjects.length ? (
                <p className={f.tell} data-phone>
                  {W.teach.tell}
                </p>
              ) : null}
            </div>
          ) : null}
          <LessonPane a={a} corner={change("teach")} />
        </div>
        <div className={s.part} data-part="resume">
          {at === "teach" ? (
            <ResumeUpload app={app} />
          ) : (
            <ResumePane a={a} corner={change("teach")} />
          )}
        </div>
        <div className={s.part} data-part="pay">
          <PayPane a={a} />
        </div>
        {/* the score report is not part of the page, so it does not stand on it */}
        {at === "teach" ? (
          <div className={s.private}>
            <ScoreUpload app={app} fail={fail} />
          </div>
        ) : null}
      </div>
      {at === "open" ? null : (
        <div className={s.dock}>
          {at === "review" ? (
            <p className={f.line}>{W.review.preview}</p>
          ) : (
            <button type="button" className={f.quiet} onClick={() => app.go(LAST[at])}>
              Back
            </button>
          )}
          {at !== "you" && at !== "review" && app.back ? <Back app={app} onGo={app.fresh} /> : null}
          {at === "teach" && !app.back && a.subjects.length ? (
            <p className={`${f.tell} ${s.wide}`}>{W.teach.tell}</p>
          ) : null}
          {at === "record" ? null : (
            <Go
              label={at === "you" ? W.you.go : at === "teach" ? W.teach.go : W.review.go}
              onClick={at === "review" ? send : next}
            />
          )}
        </div>
      )}
    </div>
  );
}
