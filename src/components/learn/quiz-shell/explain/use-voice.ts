"use client";
// The student's microphone and Karman's voice, for the ask bar. Nothing is heard or played until the
// student taps: that tap is also what lets a phone play the answer afterwards. The recording stays in the
// page until it is sent, as 16-bit mono sound, so every browser sends the same thing.
import { useCallback, useEffect, useRef, useState } from "react";
import { RATE, toWav, TURN_SECONDS } from "@/lib/voice/settings";

export type VoiceAt = "idle" | "opening" | "listening" | "speaking" | "blocked";

export interface Voice {
  at: VoiceAt;
  /** Whole seconds left in this turn, near its end. */
  secondsLeft: number | null;
  /** How loud it is now, 0 to 1, for the drawing; read each frame, never through React. */
  level(): number;
  start(): void;
  /** Ends the turn and hands over what was said; null when nothing was recorded. */
  stop(): Promise<Uint8Array<ArrayBuffer> | null>;
  /** Ends whatever is going on, and sends nothing. */
  cancel(): void;
  play(sound: ArrayBuffer): Promise<void>;
  /** Whether anyone is still here to listen: false once the student has turned the page. */
  here(): boolean;
}

type Open = { stream: MediaStream; recorder: MediaRecorder; parts: Blob[]; ear: AnalyserNode };
/** The last seconds of a turn are counted down. */
const COUNT_FROM = 10;

export function useVoice(onFull: () => void): Voice {
  const [at, setAt] = useState<VoiceAt>("idle");
  const [secondsLeft, setLeft] = useState<number | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const open = useRef<Open | null>(null);
  const said = useRef<AudioBufferSourceNode | null>(null);
  const clock = useRef<ReturnType<typeof setInterval>>(undefined);
  /** Goes up at every start and end, so a slow permission prompt answered late starts nothing. */
  const turn = useRef(0);
  const full = useRef(onFull);
  full.current = onFull;

  const quiet = useCallback(() => {
    turn.current += 1;
    clearInterval(clock.current);
    setLeft(null);
    if (said.current) {
      said.current.onended = null;
      said.current.stop();
      said.current = null;
    }
    const was = open.current;
    open.current = null;
    was?.stream.getTracks().forEach((t) => t.stop());
    return was;
  }, []);

  const cancel = useCallback(() => {
    const was = quiet();
    if (was && was.recorder.state !== "inactive") was.recorder.stop();
    setAt("idle");
  }, [quiet]);

  useEffect(
    () => () => {
      const was = quiet();
      if (was && was.recorder.state !== "inactive") was.recorder.stop();
      void ctx.current?.close();
      ctx.current = null;
    },
    [quiet]
  );

  const start = useCallback(() => {
    quiet();
    const mine = turn.current;
    setAt("opening");
    // made and woken inside the tap, which is what lets a phone play the answer later
    ctx.current ??= new AudioContext();
    void ctx.current.resume();
    const sound = ctx.current;
    (async () => {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (turn.current !== mine) return stream.getTracks().forEach((t) => t.stop());
      const ear = sound.createAnalyser();
      ear.fftSize = 512;
      sound.createMediaStreamSource(stream).connect(ear);
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      recorder.ondataavailable = (e) => parts.push(e.data);
      recorder.start();
      open.current = { stream, recorder, parts, ear };
      setAt("listening");
      const until = performance.now() + TURN_SECONDS * 1000;
      clock.current = setInterval(() => {
        const left = Math.ceil((until - performance.now()) / 1000);
        setLeft(left <= COUNT_FROM ? Math.max(0, left) : null);
        if (left > 0) return;
        clearInterval(clock.current);
        full.current();
      }, 250);
    })().catch(() => {
      if (turn.current === mine) setAt("blocked");
    });
  }, [quiet]);

  const stop = useCallback(async () => {
    const was = open.current;
    const sound = ctx.current;
    if (!was || !sound) {
      cancel();
      return null;
    }
    const ended = new Promise<void>((done) => {
      was.recorder.onstop = () => done();
    });
    if (was.recorder.state === "inactive") was.recorder.onstop?.(new Event("stop"));
    else was.recorder.stop();
    await ended;
    quiet();
    setAt("idle");
    try {
      const heard = await sound.decodeAudioData(
        await new Blob(was.parts, { type: was.recorder.mimeType }).arrayBuffer()
      );
      const seconds = Math.min(TURN_SECONDS, heard.duration);
      const flat = new OfflineAudioContext(1, Math.max(1, Math.floor(seconds * RATE)), RATE);
      const from = flat.createBufferSource();
      from.buffer = heard;
      from.connect(flat.destination);
      from.start();
      return toWav((await flat.startRendering()).getChannelData(0));
    } catch {
      return null;
    }
  }, [cancel, quiet]);

  const play = useCallback(async (bytes: ArrayBuffer) => {
    const sound = ctx.current;
    if (!sound) return;
    const mine = turn.current;
    try {
      const reply = await sound.decodeAudioData(bytes);
      // the student went on, or began to speak again
      if (turn.current !== mine || ctx.current !== sound) return;
      const from = sound.createBufferSource();
      from.buffer = reply;
      from.connect(sound.destination);
      from.onended = () => {
        if (said.current !== from) return;
        said.current = null;
        setAt("idle");
      };
      said.current = from;
      from.start();
      setAt("speaking");
    } catch {
      // the words are on the page all the same
    }
  }, []);

  const wave = useRef(new Uint8Array(256));
  const level = useCallback(() => {
    const ear = open.current?.ear;
    if (!ear) return 0;
    ear.getByteTimeDomainData(wave.current);
    let sum = 0;
    for (const x of wave.current) sum += ((x - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / wave.current.length) * 4);
  }, []);

  const here = useCallback(() => ctx.current !== null, []);

  return { at, secondsLeft, level, start, stop, cancel, play, here };
}

/** The sound of a reply just given, once; null when there is none to hear. */
export async function soundOf(say: string): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch("/api/play/talk", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ say }),
    });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

/** Whether this browser can record at all; an old one shows no microphone. */
export const canRecord = (): boolean =>
  typeof navigator !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== "undefined" &&
  typeof AudioContext !== "undefined";
