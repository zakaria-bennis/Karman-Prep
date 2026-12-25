"use client";
// The code that brings the student's phone to this question (founder, 2026-12-25), and what the phone has
// done with it so far. It asks the server while it is on screen, and stops when it is not.
import { useEffect, useRef, useState } from "react";
import type { PhoneLook } from "@/lib/quiz/check-work/by-phone";
import type { PhoneCodes, WorkDone } from "./work-state";
import styles from "./photo.module.css";

const EVERY_MS = 2_000;
type Shown = Exclude<PhoneLook["state"], "done"> | "loading" | "failed";
const WORDS: Record<Shown, string> = {
  loading: "Scan with your phone",
  waiting: "Scan with your phone",
  open: "Take the photo on your phone",
  reading: "Reading your photo",
  gone: "This code has run out",
  failed: "The code didn't load",
};

/** The code as one shape: a square for each dark spot. */
async function drawnCode(text: string): Promise<{ n: number; d: string }> {
  const { default: qrcode } = await import("qrcode-generator");
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { n, d };
}

export function PhoneCode({ phone, onDone }: { phone: PhoneCodes; onDone(done: WorkDone): void }) {
  const [state, setState] = useState<Shown>("loading");
  const [qr, setQr] = useState<{ n: number; d: string } | null>(null);
  const [round, setRound] = useState(0);
  const now = useRef({ phone, onDone });
  now.current = { phone, onDone };

  useEffect(() => {
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setState("loading");
    setQr(null);
    const ask = async (id: string) => {
      if (over) return;
      // a tab nobody looks at asks nothing; the next round is a moment away
      const look = document.hidden ? null : await now.current.phone.look(id).catch(() => null);
      if (over) return;
      if (look?.state === "done") return now.current.onDone(look.result);
      if (look) setState(look.state);
      if (look?.state !== "gone") timer = setTimeout(() => void ask(id), EVERY_MS);
    };
    void (async () => {
      try {
        const opened = await now.current.phone.open();
        if (over) return;
        if (!opened) return setState("failed");
        // after the #, so the code is never in an address a server sees
        setQr(await drawnCode(`${location.origin}/photo#${opened.code}`));
        setState("waiting");
        timer = setTimeout(() => void ask(opened.id), EVERY_MS);
      } catch {
        if (!over) setState("failed");
      }
    })();
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [round]);

  const over = state === "gone" || state === "failed";
  return (
    <div className={styles.tile} data-phone={state}>
      <span className={styles.code}>
        {qr && !over && (
          <svg
            viewBox={`0 0 ${qr.n} ${qr.n}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label="Code to scan with your phone"
          >
            <path d={qr.d} />
          </svg>
        )}
        {over && (
          <button type="button" onClick={() => setRound((r) => r + 1)}>
            {state === "gone" ? "New code" : "Try again"}
          </button>
        )}
      </span>
      <span role="status">{WORDS[state]}</span>
    </div>
  );
}
