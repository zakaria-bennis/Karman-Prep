"use client";

// Opens a lesson in its player over whatever page it was asked from: the skill's page, the Library's
// grammar list, Today. The player's code and the lesson itself load on the first open.
import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { dropSecondTap } from "../secondTap";
import { playableFor } from "@/lib/lessons/playable";
import type { Playable } from "@/lib/lessons/steps";

const LessonPlayer = dynamic(() => import("./LessonPlayer").then((m) => m.LessonPlayer), {
  ssr: false,
});

export function useLessonPlayer(
  /** It was closed; `finished` when they reached the end. */
  onClosed?: (lesson: string, finished: boolean) => void
) {
  const [up, setUp] = useState<{ lesson: Playable; part?: string } | null>(null);
  /** The lesson that would not load, by id, until the next try. */
  const [failed, setFailed] = useState<string | null>(null);

  const open = useCallback(async (id: string, part?: string) => {
    setFailed(null);
    try {
      const lesson = await playableFor(id);
      if (lesson) return setUp({ lesson, part });
    } catch {
      // the network dropped: say so where it was asked
    }
    setFailed(id);
  }, []);

  const layer = up && (
    <LessonPlayer
      lesson={up.lesson}
      part={up.part}
      onClose={(finished) => {
        setUp(null);
        dropSecondTap();
        onClosed?.(up.lesson.id, finished);
      }}
    />
  );
  return { layer, open, failed };
}
