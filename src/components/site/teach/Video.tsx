"use client";

// Teach a question, in one take: first a reading one, then a math one, each on its own. Record opens the camera, starts the
// recording, and only then asks the server for a question: there is nothing to look up before. It records while they read
// and while they teach, and what is recorded goes on its way at once (send-parts.ts), so there is little to wait for after.
// Recording again brings another question. This page keeps the recording to play it back until it is closed.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Shown } from "@/lib/apply/questions";
import { clock, LESSON, LESSON_SLACK, MOST_BYTES, type Subject } from "@/lib/apply/rules";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import QuizQuestion from "./QuizQuestion";
import type { SendParts } from "./send-parts";
import type { Application } from "./useApplication";
import type { Take } from "./useFiles";
import s from "./video.module.css";
import f from "./form.module.css";

const { most: MOST, least: LEAST } = LESSON;
/** From here on the time that is left is told. */
const NEAR = 30;
// Safari records only the first kind, and a phone's own hardware makes it
const KINDS = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];
type Phase = "ready" | "asking" | "on" | "watch";

function Player({ take }: { take: Take }) {
  const el = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const press = () => {
    setOn(!on);
    if (on) el.current?.pause();
    else el.current?.play().catch(() => setOn(false));
  };
  return (
    <>
      <video
        ref={el}
        src={take.url}
        playsInline
        preload="auto"
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onEnded={() => setOn(false)}
      />
      <button
        type="button"
        className={s.play}
        onClick={press}
        aria-label={on ? W.video.pause : W.video.play}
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
  onBusy,
  onLaptop,
  here,
}: {
  of: Subject;
  app: Application;
  /** True while the camera runs: the lake then draws less often. */
  onBusy: (on: boolean) => void;
  /** To the private link, from a phone. */
  onLaptop: (() => void) | null;
  /** Opened by that link. */
  here: boolean;
}) {
  const { choose, lesson, hold, drop, say } = app;
  const take = app.takes[of];
  const kept = app.files[of];
  const [phase, setPhase] = useState<Phase>(app.has(of) ? "watch" : "ready");
  const [q, setQ] = useState<Shown | null>(null);
  const [gone, setGone] = useState(0);
  const live = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const began = useRef(0);
  const ended = useRef(0);
  const problem = app.problems[of] ?? "";
  // refused after it was sent (too long, or not a video): the page asks for it again
  const shown: Phase = phase === "watch" && !app.has(of) ? "ready" : phase;

  const off = useCallback(() => {
    stream.current?.getTracks().forEach((x) => x.stop());
    stream.current = null;
  }, []);
  /** Ends the recording without keeping it. */
  const quit = useCallback(
    (words: string) => {
      const r = recorder.current;
      recorder.current = null;
      if (r && r.state !== "inactive") r.stop();
      off();
      setQ(null);
      say(of, words);
      setPhase(words || !app.files[of] ? "ready" : "watch");
    },
    [app.files, of, off, say]
  );
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const r = recorder.current;
      recorder.current = null;
      if (r && r.state !== "inactive") r.stop();
      off();
    };
  }, [off]);
  useEffect(() => {
    onBusy(phase === "on" || phase === "asking");
    if (live.current && stream.current) live.current.srcObject = stream.current;
    return () => onBusy(false);
  }, [phase, onBusy]);

  const finish = useCallback(() => {
    if (!ended.current) ended.current = performance.now();
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);
  const record = async () => {
    if (phase === "asking" || phase === "on") return;
    say(of, "");
    setQ(null);
    setPhase("asking");
    const parts: Blob[] = [];
    let r: MediaRecorder;
    let sends: SendParts | null = null;
    let stop: () => unknown = () => {};
    try {
      const got = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: true,
      });
      if (!alive.current) return got.getTracks().forEach((x) => x.stop());
      stream.current = got;
      const mimeType = KINDS.find((k) => MediaRecorder.isTypeSupported(k));
      r = new MediaRecorder(got, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 1_500_000,
        audioBitsPerSecond: 96_000,
      });
      r.ondataavailable = (e) => {
        if (!e.data.size) return;
        parts.push(e.data);
        sends?.add(e.data);
      };
      r.onerror = () => {
        if (recorder.current !== r) return;
        drop(of);
        quit(W.errors.full);
      };
      // Finish, the last second, or a camera that went away
      r.onstop = () => {
        off();
        if (recorder.current !== r || !alive.current) return void (sends && drop(of));
        recorder.current = null;
        const seconds = ((ended.current || performance.now()) - began.current) / 1000;
        if (seconds < LEAST || !sends) {
          drop(of);
          return quit(sends ? W.errors.short : W.errors.question);
        }
        void stop();
        sends.end();
        hold(of, {
          url: URL.createObjectURL(new Blob(parts, { type: r.mimeType })),
          seconds: Math.round(seconds),
        });
        setPhase("watch");
      };
      r.start(1000);
      recorder.current = r;
    } catch (e) {
      if (!alive.current) return;
      const name = (e as Error).name;
      return quit(
        name === "NotAllowedError" || name === "SecurityError"
          ? W.errors.refused
          : name === "NotReadableError" || name === "AbortError"
            ? W.errors.busy
            : W.errors.none
      );
    }
    // it is recording; now, and not before, the question is asked for
    began.current = performance.now();
    ended.current = 0;
    setGone(0);
    setPhase("on");
    const given = await lesson(of);
    if (!alive.current || recorder.current !== r)
      return void (typeof given !== "string" && drop(of));
    if (typeof given === "string") return quit(given);
    ({ sends, stop } = given);
    parts.forEach((x) => given.sends.add(x));
    setQ(given.question);
  };

  useEffect(() => {
    if (phase !== "on") return;
    const id = setInterval(() => {
      const n = (performance.now() - began.current) / 1000;
      setGone(Math.min(MOST, n));
      if (n >= MOST) finish();
    }, 250);
    return () => clearInterval(id);
  }, [phase, finish]);

  const pick = (file: File | undefined) => {
    if (!file) return;
    say(of, "");
    if (file.size > MOST_BYTES[of]) return say(of, W.errors.big);
    const url = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.preload = "metadata";
    probe.muted = true;
    probe.onloadedmetadata = async () => {
      const seconds = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0;
      if (seconds > MOST + LESSON_SLACK) return say(of, W.errors.long);
      if (seconds && seconds < LEAST) return say(of, W.errors.short);
      const wrong = await choose(of, file);
      if (wrong) return say(of, wrong);
      hold(of, { url, seconds });
      if (alive.current) setPhase("watch");
    };
    probe.onerror = () => say(of, W.errors.video);
    probe.src = url;
  };

  const w = W.video[of];
  if (shown === "on")
    return (
      <div id="ta-video" tabIndex={-1}>
        <QuizQuestion
          q={q}
          number={of === "reading" ? 1 : 2}
          bar={
            <>
              <div className={s.camera}>
                <video ref={live} autoPlay muted playsInline aria-label={W.video.camera} />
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

  if (shown === "watch")
    return (
      <div className={f.step} id="ta-video" tabIndex={-1}>
        <h1>{take ? W.video.watch : W.video.saved}</h1>
        {take ? (
          <div className={s.lesson}>
            <Player key={take.url} take={take} />
          </div>
        ) : kept?.seconds ? (
          <p className={f.line}>{W.video.savedLine(clock(kept.seconds))}</p>
        ) : null}
        <button type="button" className="btn" onClick={app.onward}>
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
        disabled={shown === "asking"}
      >
        <span className="lb">
          <i aria-hidden="true" />
          {W.video.record}
        </span>
      </button>
      {shown === "asking" ? (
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
          <p className={f.note}>{W.video.uploadLine}</p>
        </>
      ) : null}
      {shown === "asking" || !onLaptop ? null : (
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
