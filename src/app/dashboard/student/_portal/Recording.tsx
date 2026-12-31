"use client";

// A private session's recording, wherever it is watched: the student's past session, the parent's, the tutor's.
// It plays in the lesson films' own player. The server checks who asks each time it is opened
// (lib/recordings/actions.ts). A session that stopped and began again has more than one part.
import { useCallback, useEffect, useState } from "react";
import { openRecordingAction, type OpenRecording } from "@/lib/recordings/actions";
import { KEPT_MONTHS, type RecordingView } from "@/lib/recordings/rules";
import { LessonFilm } from "./lesson/LessonFilm";
import s from "./recording.module.css";

const SAYS: Record<Exclude<RecordingView["state"], "ready">, string> = {
  making: "The recording is being made. It shows here when it's ready.",
  failed: "The recording didn't come through yet. We're looking into it.",
  none: "This session has no recording.",
  gone: `Recordings are kept for ${KEPT_MONTHS} months. This one is gone.`,
};
export const recordingWords = (r: RecordingView): string | null =>
  r.state === "ready" ? null : SAYS[r.state];

const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export function Recording({ of, name }: { of: RecordingView; name: string }) {
  const words = recordingWords(of);
  return words ? <p className={s.says}>{words}</p> : <Player of={of} name={name} />;
}

function Player({ of, name }: { of: RecordingView; name: string }) {
  const [open, setOpen] = useState<OpenRecording | null>(null);
  const [failed, setFailed] = useState(false);
  const [part, setPart] = useState(0);
  const ask = useCallback(async () => {
    const got = await openRecordingAction(of.id).catch(() => null);
    setFailed(!got);
    if (got) setOpen(got);
  }, [of.id]);
  useEffect(() => {
    void ask();
  }, [ask]);
  const parts = open?.parts ?? [];
  const mine = parts[part];
  return (
    <div className={s.recording}>
      <LessonFilm
        // each part is a film of its own
        key={part}
        what="recording"
        name={parts.length > 1 ? `${name}, part ${part + 1}` : name}
        main={false}
        film={{
          seconds: mine?.seconds ?? 0,
          open: mine ? { watch: { video: mine.src } } : null,
          failed,
          ask,
        }}
        onSeen={() => {}}
      />
      <div className={s.under}>
        {parts.length > 1 && (
          <div className={s.parts} role="group" aria-label="Parts of the recording">
            {parts.map((_, i) => (
              <button key={i} type="button" aria-pressed={i === part} onClick={() => setPart(i)}>
                Part {i + 1}
              </button>
            ))}
          </div>
        )}
        <p>Here until {dayOf(of.until)}</p>
      </div>
    </div>
  );
}
