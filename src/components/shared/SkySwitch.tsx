"use client";

// The sun and moon switch at work in a portal: the knob sets off at the press, and the page follows when the sun is
// covered (skyTime.ts), fading in well under a second (sky-switch.css).
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { SKY_WAIT, skyStill } from "./skyTime";
import { SunMoonSwitch } from "./SunMoonSwitch";

export function SkySwitch({
  dark,
  onDark,
  className,
}: {
  dark: boolean;
  onDark: (dark: boolean) => void;
  className?: string;
}) {
  // where the knob is headed; null once the page has caught up
  const [to, setTo] = useState<boolean | null>(null);
  const waiting = useRef<{ timer: number; to: boolean } | null>(null);
  const tell = useRef(onDark);
  useEffect(() => {
    tell.current = onDark;
  });

  // leaving before the page has changed still keeps the choice
  useEffect(() => {
    const settle = () => {
      const w = waiting.current;
      if (!w) return;
      clearTimeout(w.timer);
      waiting.current = null;
      tell.current(w.to);
    };
    window.addEventListener("pagehide", settle);
    return () => {
      window.removeEventListener("pagehide", settle);
      settle();
    };
  }, []);

  const press = (button: HTMLButtonElement) => {
    const next = !(to ?? dark);
    if (waiting.current) clearTimeout(waiting.current.timer);
    waiting.current = null;
    if (next === dark) return setTo(null); // turned round before the page had changed
    if (skyStill()) {
      setTo(null);
      return onDark(next);
    }
    setTo(next);
    const timer = window.setTimeout(
      () => {
        waiting.current = null;
        const change = () =>
          flushSync(() => {
            setTo(null);
            tell.current(next);
          });
        if (!document.startViewTransition) return change();
        // the page fades behind it while the knob goes on moving (globals.css, "the sky")
        const root = document.documentElement;
        root.dataset.sky = "";
        button.style.setProperty("view-transition-name", "sky-switch");
        const done = () => {
          delete root.dataset.sky;
          button.style.removeProperty("view-transition-name");
        };
        document.startViewTransition(change).finished.then(done, done);
      },
      next ? SKY_WAIT.dark : SKY_WAIT.light
    );
    waiting.current = { timer, to: next };
  };

  return (
    <SunMoonSwitch
      dark={to ?? dark}
      aria-label="Dark mode"
      className={className}
      onClick={(e) => press(e.currentTarget)}
    />
  );
}
