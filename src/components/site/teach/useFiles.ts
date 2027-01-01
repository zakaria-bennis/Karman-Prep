"use client";

// The files of the application: what has arrived, what is on its way, and the recordings this page still holds to play.
// They go on while the applicant moves from screen to screen.
import { useCallback, useEffect, useRef, useState } from "react";
import { askQuestion, placeFile, stopLesson, wholeFile } from "@/app/(site)/teach/actions";
import type { Arrived, Files, Kind, Subject } from "@/lib/apply/rules";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import { SendParts, type Trouble } from "./send-parts";

export type Take = { url: string; seconds: number };
/** Why something was refused, in words. */
export const whyNot = (why: string) =>
  !navigator.onLine
    ? W.errors.offline
    : why === "many"
      ? W.errors.many
      : why === "gone" || why === "bad"
        ? W.errors.gone
        : W.errors.server;
function troubleText(of: Kind, t: Trouble) {
  const video = of === "reading" || of === "math";
  if (t === "gone") return W.errors.gone;
  if (t === "full") return video ? W.errors.full : W.errors.failed;
  if (t === "long") return W.errors.long;
  if (t === "short") return W.errors.short;
  if (t === "size") return video ? W.errors.big : W.errors.size;
  return video ? W.errors.video : of === "score" ? W.errors.scoreType : W.errors.resumeType;
}

export function useFiles(first: Files, trouble: (of: Kind, text: string) => void) {
  const [files, setFiles] = useState<Files>(first);
  const [takes, setTakes] = useState<Partial<Record<Subject, Take>>>({});
  /** How far each one on its way is, from 0 to 1. */
  const [going, setGoing] = useState<Partial<Record<Kind, number>>>({});
  const live = useRef<Partial<Record<Kind, { sends: SendParts; ends: Promise<void> }>>>({});

  const drop = useCallback((of: Kind) => {
    live.current[of]?.sends.drop();
    delete live.current[of];
    setGoing(({ [of]: _, ...rest }) => rest);
  }, []);
  useEffect(() => {
    const all = live;
    return () => Object.values(all.current).forEach((x) => x.sends.drop());
  }, []);

  /** Starts one on its way; whatever was on its way to the same place is let go. */
  const start = useCallback(
    (of: Kind, id: string, part: number, before?: () => Promise<unknown>) => {
      drop(of);
      const sends = new SendParts(
        id,
        part,
        async (count) => {
          await before?.();
          const r = await wholeFile({ id, count });
          if (!r.ok) return r.why === "gone" ? { trouble: "gone" } : "again";
          return "file" in r ? { file: r.file } : { trouble: r.problem as Trouble };
        },
        () => {
          const [done, all] = sends.progress;
          if (live.current[of]?.sends === sends)
            setGoing((g) => ({ ...g, [of]: all ? done / all : 0 }));
        }
      );
      const ends = sends.run().then((r) => {
        if (!r || live.current[of]?.sends !== sends) return;
        drop(of);
        if ("file" in r) return setFiles((f) => ({ ...f, [of]: r.file satisfies Arrived }));
        setTakes(({ [of as Subject]: _, ...rest }) => rest);
        trouble(of, troubleText(of, r.trouble));
      });
      live.current[of] = { sends, ends };
      setGoing((g) => ({ ...g, [of]: 0 }));
      return sends;
    },
    [drop, trouble]
  );

  /** A file from this device. The words of what is wrong, or null. */
  const choose = useCallback(
    async (of: Kind, file: File): Promise<string | null> => {
      const r = await placeFile({ kind: of, name: file.name, size: file.size }).catch(() => null);
      if (!r?.ok) return r?.why === "tries" ? W.errors.tries : r ? whyNot(r.why) : W.errors.failed;
      const sends = start(of, r.id, r.part);
      sends.add(file);
      sends.end();
      return null;
    },
    [start]
  );
  /** It is recording: the question, and the way for what is recorded. */
  const lesson = useCallback(
    async (of: Subject) => {
      const r = await askQuestion({ of }).catch(() => null);
      if (!r?.ok)
        return r?.why === "tries"
          ? W.errors.over
          : r && r.why !== "server"
            ? whyNot(r.why)
            : W.errors.question;
      let told: Promise<unknown> | null = null;
      const stop = () => (told ??= stopLesson({ id: r.id }).catch(() => (told = null)));
      return { question: r.question, sends: start(of, r.id, r.part, stop), stop };
    },
    [start]
  );
  const hold = useCallback((of: Subject, take: Take) => {
    setTakes((t) => ({ ...t, [of]: take }));
  }, []);
  /** When nothing is on its way any more. */
  const settled = useCallback(async () => {
    for (let all = Object.values(live.current); all.length; all = Object.values(live.current))
      await Promise.all(all.map((x) => x.ends));
  }, []);
  return { files, setFiles, takes, going, choose, lesson, hold, drop, settled };
}
