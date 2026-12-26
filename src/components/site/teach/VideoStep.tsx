"use client";

// The video in an application to teach: recorded here with the camera, or a file they already have. It runs
// two minutes at most and stops by itself. They watch it back before it is sent. Nothing is uploaded until
// they press Use this video, and the camera is switched off the moment it is not needed.
import { useCallback, useEffect, useRef, useState } from "react";
import { VIDEO_LEAST, VIDEO_SECONDS, clock, fileProblem } from "@/lib/apply/rules";
import type { Own } from "@/lib/apply/store";
import { Icon } from "../parts";
import { sendFile } from "./send-file";

type At = "choose" | "asking" | "ready" | "recording" | "review" | "sending" | "sent";

/** MP4 first: it plays everywhere, and can be skipped through. */
const KINDS = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];
/** Two minutes at this is about 25 MB: clear enough to see handwriting, half of what storage allows. */
const BITS = { videoBitsPerSecond: 1_500_000, audioBitsPerSecond: 96_000 };

const CAMERA: Record<string, string> = {
  NotAllowedError:
    "Your browser is blocking the camera or the microphone. Allow both for this site, then try again, or upload a video instead.",
  NotFoundError: "We couldn't find a camera and a microphone. Upload a video instead.",
  NotReadableError: "Another app is using your camera. Close it, then try again.",
};

/** How long a chosen file runs, or null when the browser cannot tell. */
const lengthOf = (url: string) =>
  new Promise<number | null>((done) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 5000);
    v.src = url;
  });

export default function VideoStep({
  own,
  sent,
  onSent,
  onTouch,
  error,
}: {
  own: Own;
  /** How long the video already sent runs; undefined when there is none, null when it isn't known. */
  sent: number | null | undefined;
  onSent: (seconds: number | null | undefined) => void;
  /** They are on it: what was said about a missing video goes away. */
  onTouch: () => void;
  /** Said when they press Send without one. */
  error: string;
}) {
  const [at, setAt] = useState<At>(sent === undefined ? "choose" : "sent");
  const [problem, setProblem] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [part, setPart] = useState(0);
  const [take, setTake] = useState<{ blob: Blob; url: string; seconds: number | null } | null>(
    null
  );
  const [canRecord, setCanRecord] = useState(true);
  const live = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const alive = useRef(true);

  const off = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);
  useEffect(() => {
    alive.current = true;
    setCanRecord(!!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");
    return () => {
      alive.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      off();
    };
  }, [off]);
  // a take's address is let go when the next one replaces it, or the page closes
  useEffect(() => () => void (take && URL.revokeObjectURL(take.url)), [take]);
  useEffect(() => {
    if ((at === "ready" || at === "recording") && live.current)
      live.current.srcObject = stream.current;
  }, [at]);

  async function camera() {
    onTouch();
    setProblem("");
    setTake(null);
    setAt("asking");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: true,
      });
      if (!alive.current) return s.getTracks().forEach((t) => t.stop());
      stream.current = s;
      setAt("ready");
    } catch (e) {
      setProblem(
        CAMERA[(e as Error).name] ??
          "The camera didn't start. Try again, or upload a video instead."
      );
      setAt("choose");
    }
  }

  function record() {
    const s = stream.current;
    if (!s) return;
    onTouch();
    setProblem("");
    const parts: Blob[] = [];
    let r: MediaRecorder;
    try {
      const mimeType = KINDS.find((k) => MediaRecorder.isTypeSupported(k));
      r = new MediaRecorder(s, { ...(mimeType ? { mimeType } : {}), ...BITS });
    } catch {
      setProblem("This browser can't record here. Upload a video instead.");
      off();
      return setAt("choose");
    }
    const began = performance.now();
    const ran = () => (performance.now() - began) / 1000;
    const tick = setInterval(() => {
      setSeconds(Math.min(VIDEO_SECONDS, ran()));
      if (ran() >= VIDEO_SECONDS && r.state === "recording") r.stop();
    }, 250);
    r.ondataavailable = (e) => e.data.size && parts.push(e.data);
    r.onstop = () => {
      clearInterval(tick);
      const long = ran();
      if (!alive.current) return;
      if (long < VIDEO_LEAST) {
        setProblem(
          `That was under ${VIDEO_LEAST} seconds. Take your time and teach the whole question.`
        );
        return setAt("ready");
      }
      off();
      const blob = new Blob(parts, { type: r.mimeType });
      setTake({ blob, url: URL.createObjectURL(blob), seconds: Math.min(VIDEO_SECONDS, long) });
      setAt("review");
    };
    recorder.current = r;
    setSeconds(0);
    r.start(1000);
    setAt("recording");
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    onTouch();
    off();
    const bad = fileProblem("video", file);
    if (bad) return setProblem(bad);
    const url = URL.createObjectURL(file);
    const long = await lengthOf(url);
    const wrong =
      long === null
        ? ""
        : long > VIDEO_SECONDS + 10
          ? `That video runs ${clock(long)}. Keep it to ${clock(VIDEO_SECONDS)}.`
          : long < VIDEO_LEAST
            ? `That video is under ${VIDEO_LEAST} seconds. Teach the whole question.`
            : "";
    if (wrong || !alive.current) {
      URL.revokeObjectURL(url);
      return setProblem(wrong);
    }
    setProblem("");
    setTake({ blob: file, url, seconds: long });
    setAt("review");
  }

  async function use() {
    if (!take) return;
    setProblem("");
    setAt("sending");
    const wrong = await sendFile(own, "video", take.blob, setPart);
    if (!alive.current) return;
    if (wrong) {
      setProblem(wrong);
      return setAt("review");
    }
    onSent(take.seconds);
    setAt("sent");
  }

  function again() {
    onSent(undefined);
    setTake(null);
    setProblem("");
    setAt("choose");
  }

  const upload = (label: string) => (
    <button type="button" className="tv-quiet" onClick={() => picker.current?.click()}>
      {label}
    </button>
  );
  const said =
    problem ||
    (error && at === "review"
      ? "Press Use this video first, so it goes with your application."
      : at === "sent" || at === "sending"
        ? ""
        : error);
  return (
    <div className="tv" id="apply-video" tabIndex={-1}>
      <div className="tv-stage" data-at={at}>
        {at === "ready" || at === "recording" ? (
          <video ref={live} autoPlay muted playsInline aria-label="Your camera" />
        ) : null}
        {(at === "review" || at === "sending" || at === "sent") && take ? (
          <video src={take.url} controls={at !== "sending"} playsInline aria-label="Your video" />
        ) : null}
        {at === "choose" || at === "asking" || (at === "sent" && !take) ? (
          <p>
            {at === "asking"
              ? "Your browser is asking to use your camera and microphone. Choose Allow."
              : at === "sent"
                ? "Your video is in."
                : `Your camera shows here. You have up to ${clock(VIDEO_SECONDS)}, and you can record it again as often as you like.`}
          </p>
        ) : null}
        {at === "recording" ? (
          <span className="tv-clock num" role="timer">
            <i aria-hidden="true" />
            {clock(seconds)} of {clock(VIDEO_SECONDS)}
          </span>
        ) : null}
      </div>
      {at === "sending" ? (
        <div className="tv-bar">
          <span aria-hidden="true">
            <i style={{ transform: `scaleX(${part})` }} />
          </span>
          <p role="status">Sending your video, {Math.floor(part * 100)}%. Keep this page open.</p>
        </div>
      ) : null}
      <div className="tv-go">
        {at === "choose" ? (
          <>
            {canRecord ? (
              <button type="button" className="tv-main" onClick={() => void camera()}>
                Turn on my camera
              </button>
            ) : null}
            {upload(canRecord ? "Upload a video instead" : "Choose a video")}
          </>
        ) : null}
        {at === "ready" ? (
          <>
            <button type="button" className="tv-main tv-rec" onClick={record}>
              Start recording
            </button>
            {upload("Upload a video instead")}
          </>
        ) : null}
        {at === "recording" ? (
          <button type="button" className="tv-main" onClick={() => recorder.current?.stop()}>
            Stop
          </button>
        ) : null}
        {at === "review" ? (
          <>
            <button type="button" className="tv-main" onClick={() => void use()}>
              Use this video
            </button>
            <button type="button" className="tv-quiet" onClick={again}>
              Try again
            </button>
          </>
        ) : null}
        {at === "sent" ? (
          <>
            <span className="tv-in" role="status">
              <Icon name="check" />
              Your video is in
            </span>
            <button type="button" className="tv-quiet" onClick={again}>
              Replace it
            </button>
          </>
        ) : null}
      </div>
      <input
        ref={picker}
        type="file"
        accept="video/mp4,video/quicktime,video/webm"
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {said ? (
        <p className="k-fieldmsg" role="alert">
          <Icon name="alert" />
          <span>{said}</span>
        </p>
      ) : null}
    </div>
  );
}
