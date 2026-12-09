"use client";

// A picture from the filmed descent (lib/footage) in a start page's window: the Daily 10's picture of
// today (DailyWorld.tsx) and Endless mode's river (EndlessStart.tsx). It is the same world as the portal
// behind it, one frame of the film, in the portal's light: the light film in light mode, the dark one in
// dark mode. It drifts slowly in, and holds still when less motion is asked for. Until it has arrived, the
// window keeps its glass.
import { useEffect, useState } from "react";
import { show } from "@/lib/flight/hold";
import { frameAt, frameUrl, type Mode } from "@/lib/footage/frames";
import styles from "./dailyStart.module.css";

const modeOf = (): Mode =>
  document.documentElement.getAttribute("data-kp-mode") === "light" ? "light" : "dark";

/** `at`: where in the descent the picture is, from 0 (the high air) to 1 (the valley). */
export function WorldWindow({ at }: { at: number }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const follow = () => setMode(modeOf());
    follow();
    const watch = new MutationObserver(follow);
    watch.observe(root, { attributes: true, attributeFilter: ["data-kp-mode"] });
    return () => watch.disconnect();
  }, []);
  // a small picture is up: the stages behind it stop drifting, so one picture moves at a time
  useEffect(() => show({}, "small"), []);
  if (!mode) return null;
  return (
    // a decoration of the window: the words beside it say what it is
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={mode}
      className={styles.world}
      src={frameUrl(mode, "desktop", frameAt(mode, at))}
      alt=""
      aria-hidden="true"
      decoding="async"
      data-painted={painted || undefined}
      onLoad={() => setPainted(true)}
    />
  );
}
