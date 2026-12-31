"use client";

// Teach one question. The question stays under frosted glass until Record is pressed; then it is picked at random from
// what they teach, there is a minute to read it, and up to two minutes to teach it. The camera is their own and the
// recording never leaves this browser. In the pictures (`stand`) a drawn room stands in for the camera.
import { useCallback, useEffect, useRef, useState } from "react";
import { Player, clock } from "./PagePieces";
import StandIn from "./StandIn";
import { pickQuestion, type Question } from "./questions";
import type { Application } from "./useApplication";
import { Problem } from "./Fields";
import { W } from "./words";
import s from "./record.module.css";

export type Phase = "ready" | "asking" | "read" | "teach" | "watch";
const READ = 60;
const TEACH = 120;
const LEAST = 5;
const KINDS = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export interface RecordSet {
  stand: boolean;
  camera: "ok" | "refused" | "none";
  phase?: Phase;
}

export default function Record({
  app,
  set,
  onUsed,
}: {
  app: Application;
  set: RecordSet;
  onUsed: () => void;
}) {
  const first = () => pickQuestion(app.a.subjects, undefined, true);
  const [phase, setPhase] = useState<Phase>(set.phase ?? (app.a.video ? "watch" : "ready"));
  const [q, setQ] = useState<Question | null>(() =>
    set.phase && set.phase !== "ready" && set.phase !== "asking" ? first() : null
  );
  const [left, setLeft] = useState(phase === "read" ? 48 : phase === "teach" ? 73 : READ);
  const [take, setTake] = useState(
    app.a.video ?? (set.phase === "watch" ? { url: null, seconds: 74 } : null)
  );
  const [problem, setProblem] = useState(
    set.camera === "refused" ? W.errors.refused : set.camera === "none" ? W.errors.none : ""
  );
  const live = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const leftNow = useRef(left);
  useEffect(() => {
    leftNow.current = left;
  }, [left]);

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
    if (live.current && stream.current) live.current.srcObject = stream.current;
  }, [phase]);

  async function record() {
    setProblem("");
    app.say("video", "");
    if (!set.stand) {
      setPhase("asking");
      try {
        const got = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
          audio: true,
        });
        if (!alive.current) return got.getTracks().forEach((x) => x.stop());
        stream.current = got;
      } catch (e) {
        if (!alive.current) return;
        setProblem((e as Error).name === "NotAllowedError" ? W.errors.refused : W.errors.none);
        return setPhase("ready");
      }
    }
    setTake(null);
    setQ((was) => pickQuestion(app.a.subjects, was?.id, set.stand && !was));
    setLeft(READ);
    setPhase("read");
  }

  const done = useCallback(
    (seconds: number, url: string | null) => {
      off();
      if (!alive.current) return;
      if (seconds < LEAST && !set.stand) {
        setProblem(W.errors.short);
        return setPhase("ready");
      }
      setTake({ url, seconds: Math.max(1, Math.round(seconds)) });
      setPhase("watch");
    },
    [off, set.stand]
  );

  const teach = useCallback(() => {
    setLeft(TEACH);
    setPhase("teach");
    const from = stream.current;
    if (!from) return;
    const parts: Blob[] = [];
    try {
      const mimeType = KINDS.find((k) => MediaRecorder.isTypeSupported(k));
      const r = new MediaRecorder(
        from,
        mimeType ? { mimeType, videoBitsPerSecond: 1_500_000 } : {}
      );
      r.ondataavailable = (e) => e.data.size && parts.push(e.data);
      r.onstop = () =>
        done(TEACH - leftNow.current, URL.createObjectURL(new Blob(parts, { type: r.mimeType })));
      r.start(1000);
      recorder.current = r;
    } catch {
      off();
      setProblem(W.errors.none);
      setPhase("ready");
    }
  }, [done, off]);
  const finish = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    else done(set.stand ? 74 : TEACH - leftNow.current, null);
  }, [done, set.stand]);

  // one clock for both: it reads down, and what comes next starts by itself at nothing left
  useEffect(() => {
    if (phase !== "read" && phase !== "teach") return;
    if (left <= 0) {
      if (phase === "read") teach();
      else finish();
      return;
    }
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [phase, left, teach, finish]);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    setProblem("");
    setTake({ url: URL.createObjectURL(f), seconds: 74 });
    setPhase("watch");
  };
  const use = () => {
    if (!take) return;
    app.set("video", take);
    onUsed();
  };

  const timed = phase === "read" || phase === "teach";
  const all = phase === "teach" ? TEACH : READ;
  return (
    <div className={s.record} data-phase={phase} id="ta-video" tabIndex={-1}>
      {phase === "ready" || phase === "asking" ? <p className={s.how}>{W.record.ready}</p> : null}
      <div className={s.stage}>
        <div className={s.sheet} aria-live="polite">
          {q ? (
            <div className={s.question} key={q.id}>
              <p>{q.text}</p>
              <p>{q.ask}</p>
              <ul>
                {q.choices.map((c, i) => (
                  <li key={c}>
                    <i>{"ABCD"[i]}</i>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className={s.cover}>
              {/* lines of a page seen through frost: no words of a question are there to be read */}
              <svg viewBox="0 0 300 190" aria-hidden="true" preserveAspectRatio="none">
                <path d="M14 22h250M14 44h268M14 66h232M14 88h140" />
                <path d="M14 122h70M14 144h92M14 166h60" />
              </svg>
              <b>{phase === "asking" ? W.record.asking : W.record.hidden}</b>
            </div>
          )}
        </div>
        <div className={s.camera} data-off={timed || phase === "watch" ? undefined : ""}>
          {phase === "watch" && take ? (
            <Player video={take} />
          ) : timed ? (
            set.stand ? (
              <StandIn />
            ) : (
              <video ref={live} autoPlay muted playsInline aria-label="Your camera" />
            )
          ) : (
            <p>{W.record.camera}</p>
          )}
          {phase === "teach" ? (
            <span className={s.on}>
              <i aria-hidden="true" />
              {W.record.teaching}
            </span>
          ) : null}
        </div>
      </div>
      <div className={s.controls}>
        {phase === "ready" || phase === "asking" ? (
          <>
            <button
              type="button"
              className={s.rec}
              onClick={() => void record()}
              disabled={phase === "asking"}
            >
              <i aria-hidden="true" />
              {W.record.record}
            </button>
            {problem ? (
              <button type="button" className={s.quiet} onClick={() => picker.current?.click()}>
                {W.record.upload}
              </button>
            ) : (
              <p className={s.clear}>{W.record.clear}</p>
            )}
          </>
        ) : null}
        {timed ? (
          <>
            <span className={s.clock} role="timer">
              <b>{clock(left)}</b>
              <small>{phase === "read" ? W.record.reading : W.record.teaching}</small>
            </span>
            <span className={s.bar} aria-hidden="true">
              <i style={{ transform: `scaleX(${left / all})` }} />
            </span>
            <button type="button" className={s.main} onClick={phase === "read" ? teach : finish}>
              {phase === "read" ? W.record.start : W.record.finish}
            </button>
          </>
        ) : null}
        {phase === "watch" ? (
          <>
            <button type="button" className={s.main} data-use onClick={use}>
              {W.record.use}
            </button>
            <button type="button" className={s.quiet} onClick={() => void record()}>
              {W.record.again}
            </button>
          </>
        ) : null}
      </div>
      <input
        ref={picker}
        type="file"
        accept="video/*"
        hidden
        onChange={(e) => {
          pickFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : (
        <Problem app={app} k="video" />
      )}
    </div>
  );
}
