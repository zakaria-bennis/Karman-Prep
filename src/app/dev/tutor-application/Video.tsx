"use client";

// Teach a question, in one take: first a reading one, then a math one, each on its own. Record opens the camera, starts the
// recording, and only then asks the server for a question (question.ts): there is nothing to look up before. It records
// while they read and while they teach. Recording again brings another question. The camera is their own and the recording
// never leaves this browser. In the pictures and films (`stand`) a drawn room stands in for the camera.
import { useCallback, useEffect, useRef, useState } from "react";
import { askQuestion } from "./question";
import type { Subject } from "./questions";
import QuizQuestion from "./QuizQuestion";
import StandIn from "./StandIn";
import type { StudentQuizQuestion } from "@/types/quiz";
import type { Application, Take } from "./useApplication";
import { W } from "./words";
import s from "./video.module.css";
import f from "./form.module.css";

const MOST = 240;
/** From here on the time that is left is told. */
const NEAR = 30;
const LEAST = 10;
const KINDS = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];
export interface VideoSet {
  stand: boolean;
  camera: "ok" | "refused" | "none";
  phase?: "on" | "watch";
}
type Phase = "ready" | "asking" | "on" | "watch";
export const clock = (n: number) =>
  `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;

function Player({ take }: { take: Take }) {
  const el = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  // the stand-in has nothing to play, so only its clock runs
  useEffect(() => {
    if (!on || take.url) return;
    const id = setInterval(() => setAt((n) => (n + 0.25 >= take.seconds ? 0 : n + 0.25)), 250);
    return () => clearInterval(id);
  }, [on, take]);
  const press = () => {
    setOn(!on);
    if (on) el.current?.pause();
    else void el.current?.play();
  };
  return (
    <>
      {take.url ? (
        <video
          ref={el}
          src={take.url}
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
        className={s.play}
        onClick={press}
        aria-label={on ? "Pause your lesson" : "Play your lesson"}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={on ? "M8 6v12M16 6v12" : "M9 6.200v11.600l9-5.800Z"} data-on={on || undefined} />
        </svg>
      </button>
      <span className={s.time}>
        {clock(at)} / {clock(take.seconds)}
      </span>
    </>
  );
}

export default function Video({
  of,
  app,
  set,
  onBusy,
  onLaptop,
  here,
}: {
  of: Subject;
  app: Application;
  set: VideoSet;
  /** True while the camera runs: the lake then draws less often. */
  onBusy: (on: boolean) => void;
  /** To the private link, from a phone. */
  onLaptop: () => void;
  /** Opened by that link. */
  here: boolean;
}) {
  const [phase, setPhase] = useState<Phase>(set.phase === "watch" || app.a[of] ? "watch" : "ready");
  const [q, setQ] = useState<StudentQuizQuestion | null>(null);
  const [gone, setGone] = useState(0);
  const [take, setTake] = useState<Take | null>(
    app.a[of] ?? (set.phase === "watch" ? { url: null, seconds: 154 } : null)
  );
  const [problem, setProblem] = useState<string>(
    set.camera === "refused" ? W.errors.refused : set.camera === "none" ? W.errors.none : ""
  );
  const live = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const began = useRef(0);
  const had = useRef<string[]>([]);
  const keep = useRef(true);

  const off = useCallback(() => {
    stream.current?.getTracks().forEach((x) => x.stop());
    stream.current = null;
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      off();
    };
  }, [off]);
  useEffect(() => {
    onBusy(phase === "on" || phase === "asking");
    if (live.current && stream.current) live.current.srcObject = stream.current;
    return () => onBusy(false);
  }, [phase, onBusy]);

  const stopWith = useCallback(
    (text: string) => {
      keep.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      off();
      setQ(null);
      setProblem(text);
      setPhase("ready");
    },
    [off]
  );
  const done = useCallback(
    (url: string | null) => {
      off();
      if (!alive.current || !keep.current) return;
      const seconds = (performance.now() - began.current) / 1000;
      if (seconds < LEAST && !set.stand) return stopWith(W.errors.short);
      setTake({ url, seconds: set.stand ? 154 : Math.round(seconds) });
      setPhase("watch");
    },
    [off, set.stand, stopWith]
  );

  const record = useCallback(async () => {
    setProblem("");
    setQ(null);
    setPhase("asking");
    keep.current = true;
    if (!set.stand) {
      try {
        const got = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
          audio: true,
        });
        if (!alive.current) return got.getTracks().forEach((x) => x.stop());
        stream.current = got;
        const mimeType = KINDS.find((k) => MediaRecorder.isTypeSupported(k));
        const r = new MediaRecorder(
          got,
          mimeType ? { mimeType, videoBitsPerSecond: 1_500_000 } : {}
        );
        const parts: Blob[] = [];
        r.ondataavailable = (e) => e.data.size && parts.push(e.data);
        r.onstop = () => done(URL.createObjectURL(new Blob(parts, { type: r.mimeType })));
        r.start(1000);
        recorder.current = r;
      } catch (e) {
        if (!alive.current) return;
        return stopWith((e as Error).name === "NotAllowedError" ? W.errors.refused : W.errors.none);
      }
    }
    // it is recording; now, and not before, the question is asked for
    began.current = performance.now();
    setGone(0);
    setTake(null);
    setPhase("on");
    const next = await askQuestion({ of, had: had.current }).catch(() => null);
    if (!alive.current) return;
    if (!next) return stopWith(W.errors.question);
    had.current.push(next.id);
    setQ(next);
  }, [of, done, set.stand, stopWith]);
  const finish = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    else done(null);
  }, [done]);

  useEffect(() => {
    if (phase !== "on") return;
    const id = setInterval(() => {
      const n = (performance.now() - began.current) / 1000;
      setGone(Math.min(MOST, n));
      if (n >= MOST) finish();
    }, 250);
    return () => clearInterval(id);
  }, [phase, finish]);

  // a picture of the recording: the same press, made for the camera that takes it
  const shown = useRef(false);
  useEffect(() => {
    if (set.phase !== "on" || shown.current) return;
    const id = setTimeout(() => {
      shown.current = true;
      void record();
    }, 0);
    return () => clearTimeout(id);
  }, [set.phase, record]);

  const pick = (file: File | undefined) => {
    if (!file) return;
    setProblem("");
    const url = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.onloadedmetadata = () => {
      const seconds = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0;
      setTake({ url, seconds });
      setPhase("watch");
    };
    probe.onerror = () => setProblem(W.errors.video);
    probe.src = url;
  };

  const w = W.video[of];
  if (phase === "on")
    return (
      <div id="ta-video" tabIndex={-1}>
        <QuizQuestion
          q={q}
          number={of === "reading" ? 1 : 2}
          bar={
            <>
              <div className={s.camera}>
                {set.stand ? (
                  <StandIn />
                ) : (
                  <video ref={live} autoPlay muted playsInline aria-label="Your camera" />
                )}
              </div>
              <p className={s.live} role="status">
                <i aria-hidden="true" />
                <span>
                  {!q
                    ? W.video.fetching
                    : gone > MOST - NEAR
                      ? `${clock(MOST - gone)} ${W.video.left}`
                      : W.video.on}
                </span>
              </p>
              <button type="button" className={s.finish} onClick={finish} disabled={!q}>
                {W.video.finish}
              </button>
            </>
          }
        />
      </div>
    );

  if (phase === "watch" && take)
    return (
      <div className={f.step} id="ta-video" tabIndex={-1}>
        <h1>{W.video.watch}</h1>
        <div className={s.lesson}>
          <Player take={take} />
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            app.set(of, take);
            app.onward();
          }}
        >
          <span className="lb">{w.use}</span>
        </button>
        <button type="button" className={f.quiet} onClick={() => void record()}>
          {W.video.again}
        </button>
      </div>
    );

  return (
    <div className={f.step} id="ta-video" tabIndex={-1}>
      <h1>{w.title}</h1>
      {here ? <p className={`${f.line} ${f.here}`}>{W.link.here}</p> : null}
      <p className={f.line}>{w.line}</p>
      {w.clear ? <p className={f.line}>{w.clear}</p> : null}
      <button
        type="button"
        className={`btn ${s.record}`}
        onClick={() => void record()}
        disabled={phase === "asking"}
      >
        <span className="lb">
          <i aria-hidden="true" />
          {W.video.record}
        </span>
      </button>
      {phase === "asking" ? (
        <p className={f.line} role="status">
          {W.video.asking}
        </p>
      ) : null}
      {problem ? (
        <>
          <p className={f.problem} role="alert">
            <span>{problem}</span>
          </p>
          <button type="button" className={f.quiet} onClick={() => picker.current?.click()}>
            {W.video.upload}
          </button>
        </>
      ) : null}
      {phase === "asking" ? null : (
        <button type="button" className={`${f.quiet} ${f.phoneOnly}`} onClick={onLaptop}>
          {W.link.go}
        </button>
      )}
      <input
        ref={picker}
        type="file"
        accept="video/*"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
