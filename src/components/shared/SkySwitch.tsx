"use client";

// The day and night toggle at work in a portal: the knob and the page set off together, at the press (founder,
// 2026-12-28: the speed of a normal button). The page takes its new colors in one frame, and only the place behind
// it turns (lib/themes/sky-turn.ts), so a second press turns everything back at once.
import { flushSync } from "react-dom";
import { settleColors } from "@/lib/themes/sky-turn";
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
  return (
    <SunMoonSwitch
      toggle
      dark={dark}
      aria-label="Dark mode"
      className={className}
      onClick={() => {
        flushSync(() => onDark(!dark));
        settleColors();
      }}
    />
  );
}
