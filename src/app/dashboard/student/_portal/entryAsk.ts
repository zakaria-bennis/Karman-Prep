// When a new Cohort or Private student is asked their way in (Entry.tsx, which loads only then).
import { useEffect, useState } from "react";
import type { EntryState } from "@/lib/score-reports/rules";

const AWAY = "kp-entry-later";

/** Put away for this visit (the tab), so the student is not asked twice in one sitting. */
export function entryPutAway(): boolean {
  try {
    return sessionStorage.getItem(AWAY) === "1";
  } catch {
    return false;
  }
}

export function putEntryAway() {
  try {
    sessionStorage.setItem(AWAY, "1");
  } catch {
    // a private window may refuse storage: it simply asks again next time
  }
}

/** Whether the way in is asked now: a taught plan with neither a report nor the placement exam in,
 *  and not put away this visit. Read once the page is in the browser (the tab keeps "Later"). */
export function useEntryAsk(entry: EntryState | null): [boolean, () => void] {
  const [asking, setAsking] = useState(false);
  useEffect(() => setAsking(!!entry && !entry.done && !entryPutAway()), [entry]);
  return [asking, () => setAsking(false)];
}
