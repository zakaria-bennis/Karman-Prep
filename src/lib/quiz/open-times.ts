// How long each question of a timed round was open, by the round's own clock (the time trial's pacing
// bars, 2026-12-28). The round's clock never stops: not for a student working on paper, not for a hidden
// page, not for a reload. So neither does this: every moment of the round belongs to the question that was
// open, and the times together are the time the round used. (record.ts leaves out idle and away time; that
// is the time everything else goes by.) Kept in the tab's own storage, so a reload loses nothing.

const key = (attemptKey: string) => `karman-quiz-open:${attemptKey}`;

interface Open {
  /** Milliseconds each question has been open. */
  ms: Record<string, number>;
  /** The question open now, and since when. */
  id: string;
  since: number;
}

function read(attemptKey: string): Open | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(key(attemptKey)) ?? "null") as Open | null;
    return kept && typeof kept.since === "number" && kept.ms ? kept : null;
  } catch {
    return null;
  }
}

export interface OpenTimes {
  /** `id` is the question open from `now` on (the server's clock, as everywhere here). */
  show(id: string, now: number): void;
  /** Milliseconds each question has been open, up to `now`. */
  upTo(now: number): Record<string, number>;
}

/** `start` and `end`: the round's own. `fresh`: nothing was answered before this screen opened, so the
 *  first question has been open since the start; otherwise what came before is not known here. */
export function openTimes(
  attemptKey: string,
  round: { start: number; end: number; fresh: boolean }
): OpenTimes {
  let open = read(attemptKey);
  const inRound = (now: number) => Math.min(Math.max(now, round.start), round.end);
  const pass = (at: number) => {
    if (!open) return;
    const more = Math.max(0, at - open.since);
    open = { ...open, ms: { ...open.ms, [open.id]: (open.ms[open.id] ?? 0) + more }, since: at };
  };
  return {
    show(id, now) {
      const at = inRound(now);
      if (open) {
        pass(at);
        open = { ...open, id };
      } else open = { ms: {}, id, since: round.fresh ? round.start : at };
      try {
        sessionStorage.setItem(key(attemptKey), JSON.stringify(open));
      } catch {
        /* Without storage it is kept until a reload. */
      }
    },
    upTo(now) {
      pass(inRound(now));
      return { ...open?.ms };
    },
  };
}

const spentKey = (attemptKey: string) => `karman-quiz-spent:${attemptKey}`;

/** The stopwatch time saved with each answer (milliseconds the page showed the question), as this tab
 *  kept it: a reload starts the page's stopwatch again, and without this every question already left was
 *  saved with 0 seconds. It is not the open time above: nothing is counted while the page was closed. */
export function keptSpent(attemptKey: string): Record<string, number> {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(spentKey(attemptKey)) ?? "null");
    if (!kept || typeof kept !== "object") return {};
    return Object.fromEntries(
      Object.entries(kept).filter(([, ms]) => typeof ms === "number" && ms >= 0)
    );
  } catch {
    return {};
  }
}

export function keepSpent(attemptKey: string, ms: Record<string, number>) {
  try {
    sessionStorage.setItem(spentKey(attemptKey), JSON.stringify(ms));
  } catch {
    /* Without storage it is kept until a reload. */
  }
}

/** Both kinds of time, once the round is in. */
export function forgetOpenTimes(attemptKey: string) {
  try {
    sessionStorage.removeItem(key(attemptKey));
    sessionStorage.removeItem(spentKey(attemptKey));
  } catch {
    /* Nothing stored. */
  }
}
