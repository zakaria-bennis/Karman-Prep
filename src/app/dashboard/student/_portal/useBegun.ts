// How far the student got in work they started and left, so its row says "4 of 10" and Keep going.
import { useCallback, useState } from "react";
import type { Begun } from "@/lib/portal/begun";
import type { Work } from "./homeworkData";
import { useLessons } from "./lesson/lessonStore";
import { usePortalData } from "./portalData";
import type { PlayRequest } from "./play/usePlay";

/** Where the account keeps it (src/lib/portal/begun.ts); null for what it does not keep. */
function keyOf(request: PlayRequest | null): string | null {
  if (request?.kind === "daily") return "daily";
  if (request?.kind === "set") return `set:${request.skillId}`;
  if (request?.kind === "review" && !request.setId) return `review:${request.skillId ?? "log"}`;
  return null;
}

export function useBegun() {
  const kept = usePortalData()?.begun;
  const lessons = useLessons().all;
  /** Left on this page a moment ago, by the id of its row: the account's copy follows. */
  const [here, setHere] = useState<Record<string, Begun>>({});
  const leftAt = useCallback((id: string, at?: Begun) => {
    if (at?.answered) setHere((h) => ({ ...h, [id]: at }));
  }, []);
  /** The one further on: it may have been carried on from the Library since. */
  const begun = (id: string, request: PlayRequest | null): Begun | undefined => {
    const key = keyOf(request);
    const saved = key ? kept?.[key] : undefined;
    const mine = here[id];
    return mine && saved ? (saved.answered > mine.answered ? saved : mine) : (mine ?? saved);
  };
  /** A lesson left part way: it opens where they were. */
  const midLesson = (work: Work) => {
    const mine = work.task?.type === "lesson" ? lessons[work.task.skillId] : undefined;
    return !!mine?.place && !mine.done;
  };
  return { begun, midLesson, leftAt, levelCheck: kept?.["level-check"] };
}
