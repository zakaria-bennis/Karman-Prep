"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { quizSoundsEnabled, setQuizSounds, subscribeQuizSounds } from "@/lib/sound";

/** The quiz's Sounds switch (src/lib/sound/quiz-switch.ts), for the menus outside the quiz. */
export default function SoundControl() {
  const enabled = useSyncExternalStore(subscribeQuizSounds, quizSoundsEnabled, () => true);
  const Icon = enabled ? Volume2 : VolumeX;
  return (
    <div className="mt-4 border-t border-bronze/40 pt-3">
      <button
        type="button"
        aria-pressed={enabled}
        onClick={() => setQuizSounds(!enabled)}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left text-sm text-ivory hover:bg-surface-raised"
      >
        <span className="flex items-center gap-2">
          <Icon className="h-4 w-4" aria-hidden="true" />
          Quiz sounds
        </span>
        <span>{enabled ? "On" : "Off"}</span>
      </button>
    </div>
  );
}
