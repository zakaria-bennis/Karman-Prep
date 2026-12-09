"use client";
// Plays one Rive character file (assets/rive/<option>, published to public/rive/<option>.riv).
// Each file has one state machine, "Play": its opening moment once, then a quiet loop ("wait").
// With less motion asked for (the device or the portal's Reduce motion), the opening is skipped and
// the character holds still in its resting pose: the first frame of "wait". No sound: the files
// carry none. The runtime's WebAssembly comes from Rive's CDN for now; before a character ships on
// a real page, serve it from this site (RuntimeLoader.setWasmUrl) and allow it in the CSP.
import { useEffect, useRef } from "react";
import { prefersStill } from "@/lib/painting/motion";

export function RiveCharacter({
  src,
  label,
  replay = 0,
  className,
}: {
  /** The .riv file's URL. */
  src: string;
  /** What a screen reader hears for the picture. */
  label: string;
  /** Change this number to play the opening again. */
  replay?: number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<import("@rive-app/canvas-lite").Rive | null>(null);

  useEffect(() => {
    let gone = false;
    let resize: (() => void) | undefined;
    (async () => {
      const rive = await import("@rive-app/canvas-lite");
      if (gone || !canvas.current) return;
      const still = prefersStill();
      const r = new rive.Rive({
        src,
        canvas: canvas.current,
        layout: new rive.Layout({ fit: rive.Fit.Contain, alignment: rive.Alignment.Center }),
        ...(still
          ? { animations: "wait", autoplay: false }
          : { stateMachine: "Play", autoplay: true }),
        onLoad: () => r.resizeDrawingSurfaceToCanvas(),
      });
      player.current = r;
      resize = () => r.resizeDrawingSurfaceToCanvas();
      window.addEventListener("resize", resize);
    })();
    return () => {
      gone = true;
      if (resize) window.removeEventListener("resize", resize);
      player.current?.cleanup();
      player.current = null;
    };
  }, [src]);

  useEffect(() => {
    const r = player.current;
    if (!replay || !r || prefersStill()) return;
    r.reset({ stateMachine: "Play", autoplay: true });
  }, [replay]);

  return <canvas ref={canvas} role="img" aria-label={label} className={className} />;
}
