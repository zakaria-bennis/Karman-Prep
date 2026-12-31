"use client";

// The page an applicant builds, made of the tutor portal's own pieces: its menu's pictures (marks.tsx), Today's banner on
// a painted place (NextBanner's styles and SchedulePhoto), the next lesson's list, and Pay. The mountains stand at night
// while the page is empty, take the evening's light with the first answers, and the sun is up when it is whole.
import { useEffect, useRef, useState, type ReactNode } from "react";
import PhotoScene from "@/app/dashboard/student/_portal/SchedulePhoto";
import { PLACES } from "@/app/dashboard/student/_portal/scenes/photos";
import { Mark } from "@/app/tutor/_portal/marks";
import t from "@/app/tutor/_portal/today.module.css";
import { glass } from "@/components/portal-kit/kit";
import StandIn from "./StandIn";
import type { Answers, Video } from "./useApplication";
import { youDone } from "./useApplication";
import { MISSED, RATE, SUBJECTS, W } from "./words";
import s from "./page.module.css";

const HOURS = [PLACES.mountains.night, PLACES.mountains.sunset, PLACES.mountains.sunrise];
/** How light it is on the page: 0 empty, 1 begun, 2 whole. */
export const hourOf = (a: Answers) => (a.video ? 2 : youDone(a) ? 1 : 0);

export function Scene({ hour }: { hour: number }) {
  // only the hour it is and the one it was are drawn, the new one coming up over the old
  const [was, setWas] = useState(hour);
  useEffect(() => {
    const id = setTimeout(() => setWas(hour), 2000);
    return () => clearTimeout(id);
  }, [hour]);
  return (
    <span className={s.scene} aria-hidden="true">
      {HOURS.map((photo, i) =>
        i === hour || i === was ? (
          <span
            key={photo.src}
            className={s.hour}
            data-new={i === hour && i !== was ? "" : undefined}
          >
            <PhotoScene photo={photo} night={i === 0} className={s.photo} />
          </span>
        ) : null
      )}
    </span>
  );
}

/** A name that is written as it is typed: each new letter comes in like ink. */
export function Written({ text, empty }: { text: string; empty: string }) {
  if (!text.trim()) return <span className={s.empty}>{empty}</span>;
  return (
    <>
      {[...text].map((c, i) => (
        <span key={i} className={s.letter} aria-hidden="true">
          {c}
        </span>
      ))}
      <span className={s.sr}>{text}</span>
    </>
  );
}

export function Pills({ a }: { a: Answers }) {
  return (
    <ul className={s.pills} aria-label="Teaches">
      {SUBJECTS.filter((x) => a.subjects.includes(x)).map((x) => (
        <li key={x} data-kind={x === "Math" ? "math" : "rw"} data-land={x}>
          {x}
        </li>
      ))}
    </ul>
  );
}

export function Banner({ a, children }: { a: Answers; children?: ReactNode }) {
  return (
    <div className={`${t.next} ${s.banner}`} data-long={a.name.length > 24 ? "" : undefined}>
      <Scene hour={hourOf(a)} />
      {children ?? (
        <div className={s.words}>
          <h2>
            <Written text={a.name} empty={W.you.nameOnPage} />
          </h2>
          <p>{W.page.role}</p>
          <Pills a={a} />
        </div>
      )}
    </div>
  );
}

function Pane({
  name,
  title,
  full,
  children,
  corner,
}: {
  name: string;
  title: string;
  full: boolean;
  children?: ReactNode;
  corner?: ReactNode;
}) {
  return (
    <section
      className={`${glass} ${s.pane} ${s[name] ?? ""}`}
      data-pane={name}
      data-full={full ? "" : undefined}
      aria-label={title}
    >
      <header>
        <h3>{title}</h3>
        {corner}
      </header>
      {children}
    </section>
  );
}

export function LessonPane({ a, corner }: { a: Answers; corner?: ReactNode }) {
  const rows = SUBJECTS.filter((x) => a.subjects.includes(x)).flatMap((x) =>
    MISSED[x].map(([skill, missed]) => ({ x, skill, missed }))
  );
  return (
    <Pane
      name="lesson"
      title={rows.length ? W.page.lessonOf : W.page.lesson}
      full={rows.length > 0}
      corner={corner}
    >
      <ul className={s.rows}>
        {rows.map((r) => (
          <li key={r.skill} data-kind={r.x === "Math" ? "math" : "rw"}>
            <b>{r.skill}</b>
            <small>{r.missed}</small>
          </li>
        ))}
      </ul>
    </Pane>
  );
}

export function PayPane({ a }: { a: Answers }) {
  const on = youDone(a);
  return (
    <Pane name="pay" title={W.page.pay} full={on}>
      {on ? (
        <div className={s.payIn}>
          <p className={s.sum}>
            <b>{RATE}</b> {W.page.hour}
          </p>
          <p className={s.small}>{W.page.noShow}</p>
        </div>
      ) : null}
    </Pane>
  );
}

export function ResumePane({ a, corner }: { a: Answers; corner?: ReactNode }) {
  return (
    <Pane name="resume" title={W.page.resume} full={!!a.resume} corner={corner}>
      {a.resume ? (
        <p className={s.file}>
          <Mark name="homework" size={28} />
          <span>{a.resume}</span>
        </p>
      ) : null}
    </Pane>
  );
}

export const clock = (n: number) =>
  `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;

/** Their recording, or its stand-in, with the one button that plays it. */
export function Player({ video }: { video: Video }) {
  const el = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  // the stand-in has nothing to play, so only its clock runs
  useEffect(() => {
    if (!on || video.url) return;
    const id = setInterval(() => setAt((n) => (n + 0.25 >= video.seconds ? 0 : n + 0.25)), 250);
    return () => clearInterval(id);
  }, [on, video]);
  const press = () => {
    setOn(!on);
    if (on) el.current?.pause();
    else void el.current?.play();
  };
  return (
    <div className={s.player}>
      {video.url ? (
        <video
          ref={el}
          src={video.url}
          playsInline
          preload="auto"
          onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
          onEnded={() => setOn(false)}
        />
      ) : (
        <StandIn />
      )}
      <button
        type="button"
        onClick={press}
        aria-label={on ? "Pause your lesson" : "Play your lesson"}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {on ? (
            <path d="M8 6v12M16 6v12" strokeWidth="3.4" />
          ) : (
            <path d="M9 6.200v11.600l9-5.800Z" fill="currentColor" />
          )}
        </svg>
      </button>
      <span className={s.time}>
        {clock(at)} / {clock(video.seconds)}
      </span>
      <i className={s.along} style={{ transform: `scaleX(${Math.min(1, at / video.seconds)})` }} />
    </div>
  );
}

export function VideoPane({ a, corner }: { a: Answers; corner?: ReactNode }) {
  return (
    <Pane name="video" title={W.page.video} full={!!a.video} corner={corner}>
      {a.video ? <Player video={a.video} /> : null}
    </Pane>
  );
}

const RAIL = ["today", "students", "schedule", "homework", "chat", "pay"] as const;

/** The whole page: beside the form in A, a card on top of it on a phone. */
export default function TutorPage({ a }: { a: Answers }) {
  return (
    <div className={`${s.page} ${t.today}`} data-page data-empty={a.name.trim() ? undefined : ""}>
      <div className={`${glass} ${s.rail}`} aria-hidden="true">
        {RAIL.map((x) => (
          <span key={x} data-on={x === "today" ? "" : undefined}>
            <Mark name={x} size={24} />
          </span>
        ))}
      </div>
      <Banner a={a} />
      <VideoPane a={a} />
      <LessonPane a={a} />
      <ResumePane a={a} />
      <PayPane a={a} />
    </div>
  );
}
