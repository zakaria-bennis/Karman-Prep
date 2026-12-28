"use client";
import { useEffect, useRef, useState } from "react";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import { kit } from "@/components/portal-kit/kit";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { blobOf, jpegOfFile, sendUpright } from "@/components/learn/quiz-shell/work/photo";
import type { PhoneSaid } from "@/lib/quiz/check-work/by-phone";
import { PHOTO_WORDS } from "@/lib/quiz/check-work/photo-words";

const send = async (code: string, picture?: string): Promise<PhoneSaid> => {
  const res = await fetch("/api/photo", {
    method: picture ? "POST" : "GET",
    headers: { "x-photo-code": code },
    cache: "no-store",
    ...(picture ? { body: blobOf(picture) } : {}),
  });
  return (await res.json()) as PhoneSaid;
};

export function PhonePhoto() {
  const [said, setSaid] = useState<PhoneSaid | null>(null);
  const [busy, setBusy] = useState(false);
  /** The photo never arrived: nothing is wrong with it. */
  const [lost, setLost] = useState(false);
  const code = useRef("");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const open = () => {
      code.current = location.hash.slice(1);
      setSaid(null);
      // a code that could not be looked up may still be good: the photo itself will tell
      send(code.current)
        .then((s) => setSaid(s.state === "gone" ? s : { state: "open" }))
        .catch(() => setSaid({ state: "open" }));
    };
    open();
    // a second code scanned into the same tab
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const take = async (taken: File | undefined) => {
    if (!taken) return;
    setBusy(true);
    setLost(false);
    const picture = await jpegOfFile(taken);
    const now = picture
      ? await sendUpright(
          picture,
          (p) => send(code.current, p),
          (s) => s.top
        ).catch((): PhoneSaid => {
          setLost(true);
          return { state: "again" };
        })
      : ({ state: "again" } as const);
    setSaid(now);
    setBusy(false);
  };

  const state = said?.state;
  if (said?.urgent)
    return (
      <JoinFrame title="Please read this">
        <p role="status">{said.urgent}</p>
      </JoinFrame>
    );
  if (state === "gone")
    return (
      <JoinFrame title="This code has run out">
        <p role="status">Get a new code on your computer.</p>
      </JoinFrame>
    );
  if (state === "done" || state === "limit")
    return (
      <JoinFrame title={state === "done" ? "Done" : "Photo of your work"}>
        <p role="status">{state === "done" ? "Look at your computer." : PHOTO_WORDS.limit}</p>
      </JoinFrame>
    );
  const again = state === "blank" || state === "turned" || state === "again";
  return (
    <JoinFrame title="Photo of your work">
      <p role="status">
        {busy
          ? "Reading your photo"
          : again
            ? PHOTO_WORDS[lost ? "lost" : state === "again" ? "error" : "blank"]
            : "Fit your work for this question in the photo."}
      </p>
      <input
        ref={file}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          void take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className={frame.actions}>
        <button
          type="button"
          className={kit.go}
          disabled={busy || !said}
          onClick={() => file.current?.click()}
        >
          {busy ? "Checking" : again ? "Take it again" : "Take photo"}
        </button>
      </div>
    </JoinFrame>
  );
}
