"use client";

// Asks the server for a skill's lesson film (lib/lessons/film-actions.ts). The list of films is here in the
// page, so the film's place on it is kept from the first moment and nothing moves when the answer comes.
import { useCallback, useEffect, useState } from "react";
import { filmFor } from "@/lib/lessons/films";
import { openFilmAction, type OpenFilm } from "@/lib/lessons/film-actions";

/** What the player needs (LessonFilm.tsx). */
export interface PlayedFilm {
  seconds: number;
  /** What the server gave, or null while it is on its way. */
  open: { still?: string; watch: { video: string; captions?: string } | null } | null;
  failed: boolean;
  /** Asks again: after a failure, or when the film's pass has run out. */
  ask(): Promise<void>;
}
export interface SkillFilm extends PlayedFilm {
  open: OpenFilm | null;
}

/** Null when the skill has no film, or this visitor is given none. */
export function useSkillFilm(id: string | null): SkillFilm | null {
  const entry = id ? filmFor(id) : null;
  const [got, setGot] = useState<{ id: string; open: OpenFilm | null; failed: boolean } | null>(
    null
  );
  const has = entry !== null;
  const ask = useCallback(async () => {
    if (!id || !has) return;
    try {
      const open = await openFilmAction(id);
      setGot({ id, open, failed: false });
    } catch {
      // the network dropped: a film already open stays, and says so itself
      setGot((was) => ({ id, open: was?.id === id ? was.open : null, failed: true }));
    }
  }, [id, has]);
  useEffect(() => {
    void ask();
  }, [ask]);

  const mine = got?.id === id ? got : null;
  if (!entry || (mine && !mine.open && !mine.failed)) return null;
  return { seconds: entry.seconds, open: mine?.open ?? null, failed: mine?.failed ?? false, ask };
}
