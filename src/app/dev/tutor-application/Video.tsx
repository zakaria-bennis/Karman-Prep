"use client";

// Teach one question, in one take. Record opens the camera, starts the recording, and only then asks the server for a
// question (question.ts): there is nothing to look up before. It records while they read and while they teach. Recording
// again brings another question. The camera is their own and the recording never leaves this browser. In the pictures and
// films (`stand`) a drawn room stands in for the camera.
import { useCallback, useEffect, useRef, useState } from "react";
import { askQuestion } from "./question";
import type { Question } from "./questions";
import StandIn from "./StandIn";
import type { Application, Video as Take } from "./useApplication";
import { Problem } from "./Fields";
import { W } from "./words";
import s from "./video.module.css";
import f from "./form.module.css";

const MOST = 240;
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

function Chart({ chart }: { chart: Question["chart"] }) {
  return (
    <figure className={s.chart}>
      <figcaption>
        {chart.title} <span>({chart.unit})</span>
      </figcaption>
      <dl>
        {chart.bars.map(([name, n], i) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <i
                style={{
                  width: `${(n / chart.most) * 100}%`,
                  animationDelay: `${0.35 + i * 0.09}s`,
                }}
              />
              <b>{n}</b>
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}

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
  app,
  set,
  onUsed,
  onBusy,
}: {
  app: Application;
  set: VideoSet;
  onUsed: () => void;
  /** True while the camera runs: the lake then draws less often. */
  onBusy: (on: boolean) => void;
}) {
  const [phase, setPhase] = useState<Phase>(
    set.phase === "watch" || app.a.video ? "watch" : "ready"
  );
  const [q, setQ] = useState<Question | null>(null);
  const [gone, setGone] = useState(0);
  const [take, setTake] = useState<Take | null>(
    app.a.video ?? (set.phase === "watch" ? { url: null, seconds: 154 } : null)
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
    app.say("video", "");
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
    const next = await askQuestion({ had: had.current }).catch(() => null);
    if (!alive.current) return;
    if (!next) return stopWith(W.errors.question);
    had.current.push(next.id);
    setQ(next);
  }, [app, done, set.stand, stopWith]);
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

  if (phase === "on")
    return (
      <div className={s.on} id="ta-video" tabIndex={-1} data-wide>
        <div className={s.top}>
          <div className={s.camera}>
            {set.stand ? (
              <StandIn />
            ) : (
              <video ref={live} autoPlay muted playsInline aria-label="Your camera" />
            )}
          </div>
          <p className={s.live} role="timer" aria-label={W.video.on}>
            <i aria-hidden="true" />
            <span>
              <span className={s.word}>{W.video.on} </span>
              <b>{clock(gone)}</b>
            </span>
          </p>
          <button type="button" className={`btn ${s.finish}`} onClick={finish} disabled={!q}>
            <span className="lb">{W.video.finish}</span>
          </button>
        </div>
        <div className={s.sheet} aria-live="polite">
          {q ? (
            <div className={s.question} key={q.id}>
              <div className={s.source}>
                <Chart chart={q.chart} />
                <p>{q.text}</p>
              </div>
              <div className={s.asked}>
                <p>
                  <b>{q.ask}</b>
                </p>
                <ul>
                  {q.choices.map((c, i) => (
                    <li key={c}>
                      <i>{"ABCD"[i]}</i>
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className={s.wait}>{W.video.fetching}</p>
          )}
        </div>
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
            app.set("video", take);
            onUsed();
          }}
        >
          <span className="lb">{W.video.use}</span>
        </button>
        <button type="button" className={f.quiet} onClick={() => void record()}>
          {W.video.again}
        </button>
      </div>
    );

  return (
    <div className={f.step} id="ta-video" tabIndex={-1}>
      <h1>{W.video.title}</h1>
      <p className={f.line}>{W.video.line}</p>
      <p className={f.line}>{W.video.clear}</p>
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
      ) : (
        <Problem app={app} k="video" />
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
