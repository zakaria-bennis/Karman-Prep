"use client";
// The computer's own camera, in the explanation (founder, 2026-12-25: his pick of three). The view is not
// turned round as a mirror is, so the writing on the page can be read. It stands still once the photo is
// taken, while it is read. The camera is off as soon as this closes.
import { useEffect, useRef, useState } from "react";
import { jpegOf, shownPart } from "./photo";
import styles from "./photo.module.css";

export type CameraTrouble = "blocked" | "none" | "busy";
const troubleOf = (error: unknown): CameraTrouble => {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
  return name === "NotReadableError" || name === "AbortError" ? "busy" : "none";
};

export function Camera({
  busy,
  onTake,
  onTrouble,
  onPhone,
}: {
  busy: boolean;
  onTake(picture: string | null): void;
  onTrouble(why: CameraTrouble): void;
  onPhone(): void;
}) {
  const view = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const trouble = useRef(onTrouble);
  trouble.current = onTrouble;

  useEffect(() => {
    let over = false;
    let stream: MediaStream | null = null;
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return trouble.current("none");
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            width: { ideal: 1920 },
            height: { ideal: 1440 },
            facingMode: { ideal: "environment" },
          },
        });
        const video = view.current;
        if (over || !video) return stream.getTracks().forEach((t) => t.stop());
        // pulled out, or taken away in the browser's own menu
        stream.getVideoTracks()[0]?.addEventListener("ended", () => trouble.current("busy"));
        video.srcObject = stream;
        await video.play();
      } catch (error) {
        if (!over) trouble.current(troubleOf(error));
      }
    })();
    return () => {
      over = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    const video = view.current;
    if (!video?.srcObject) return;
    if (busy) video.pause();
    else void video.play().catch(() => {});
  }, [busy]);

  const take = () => {
    const video = view.current;
    if (!video?.videoWidth) return;
    const size = { w: video.videoWidth, h: video.videoHeight };
    onTake(jpegOf(video, shownPart(size, { w: video.clientWidth, h: video.clientHeight })));
  };

  return (
    <>
      <div className={styles.view}>
        <video
          ref={view}
          muted
          playsInline
          data-ready={ready || undefined}
          aria-label="Your camera"
          onLoadedData={() => setReady(true)}
        />
      </div>
      <div className={styles.foot}>
        <button type="button" className={styles.soft} disabled={busy} onClick={onPhone}>
          Use my phone
        </button>
        <button type="button" className={styles.go} disabled={busy || !ready} onClick={take}>
          {busy ? "Checking" : "Take photo"}
        </button>
      </div>
    </>
  );
}
