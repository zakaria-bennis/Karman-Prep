"use client";
// A photo of paper work, on a computer (founder, 2026-12-25): the camera it has, or a code for the phone,
// side by side under "Your work"; then the camera opens in the same place, and the question stays in view.
import { useEffect, useRef, useState } from "react";
import { PHOTO_WORDS } from "@/lib/quiz/check-work/photo-words";
import { Camera, type CameraTrouble } from "./Camera";
import { PhoneCode } from "./PhoneCode";
import type { PhotoCheck, WorkDone } from "./work-state";
import styles from "./photo.module.css";

const TROUBLE: Record<CameraTrouble, string> = {
  blocked: "Your browser is blocking the camera. Allow it for this site, or use your phone.",
  none: "We couldn't find a camera on this computer. Use your phone.",
  busy: "The camera stopped. Close other apps that use it, or use your phone.",
};

export function AddPhoto({
  photo,
  busy,
  onTaken,
}: {
  photo: PhotoCheck;
  busy: boolean;
  /** It was read, and what was found is in its place. */
  onTaken(): void;
}) {
  const [camera, setCamera] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  // the camera and the choice take each other's place: the cursor stays here, so Escape and Tab still work
  const root = useRef<HTMLDivElement>(null);
  const was = useRef(camera);
  useEffect(() => {
    if (was.current !== camera) root.current?.focus({ preventScroll: true });
    was.current = camera;
  }, [camera]);
  const take = async (picture: string | null) => {
    setSaid(null);
    const came = picture ? await photo.send(picture) : "error";
    if (came === "ok") onTaken();
    else setSaid(PHOTO_WORDS[came]);
  };
  return (
    <div ref={root} tabIndex={-1} className={styles.add}>
      {camera ? (
        <Camera
          busy={busy}
          onTake={(p) => void take(p)}
          onPhone={() => {
            setSaid(null);
            setCamera(false);
          }}
          onTrouble={(why) => {
            setSaid(TROUBLE[why]);
            setCamera(false);
          }}
        />
      ) : (
        <div className={styles.two}>
          <button
            type="button"
            className={styles.tile}
            onClick={() => {
              setSaid(null);
              setCamera(true);
            }}
          >
            <CameraMark />
            <span>Use this camera</span>
          </button>
          <PhoneCode
            phone={photo.phone}
            onDone={(done: WorkDone) => {
              photo.take(done);
              onTaken();
            }}
          />
        </div>
      )}
      <p role="status">{said}</p>
    </div>
  );
}

const CameraMark = () => (
  <svg
    width="44"
    height="44"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M4.6 7.4h2.7l1.5-2.2h6.4l1.5 2.2h2.7c1 0 1.8.8 1.8 1.8v8.2c0 1-.8 1.8-1.8 1.8H4.6c-1 0-1.8-.8-1.8-1.8V9.2c0-1 .8-1.8 1.8-1.8Z" />
    <circle cx="12" cy="13" r="3.7" />
  </svg>
);
