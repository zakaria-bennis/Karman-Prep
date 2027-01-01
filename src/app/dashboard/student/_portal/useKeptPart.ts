// On a phone Progress and Rewards show one part at a time. A refresh comes back to the part that was open, and not to
// the first: it is kept with this step of the browser, so the page opened anew from the menu starts at its first.
import { useEffect, useLayoutEffect, useRef, useState } from "react";

type Kept = { kpPart?: { owner: string; part: string } } | null;

export function useKeptPart<T extends string>(owner: string, parts: readonly T[]) {
  const [part, setPart] = useState<T>(parts[0]);
  const found = useRef<T | null>(null);
  useLayoutEffect(() => {
    const kept = (window.history.state as Kept)?.kpPart;
    found.current = (kept?.owner === owner && parts.find((p) => p === kept.part)) || null;
    if (found.current) setPart(found.current);
    // once, as the page opens: the server does not know it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // after every draw, since a refresh of the page's data writes the step anew
  useEffect(() => {
    // the first draw, before the part it found is shown: written now, it took that part from the step being left
    if (found.current && found.current !== part) return;
    found.current = null;
    const kept = (window.history.state as Kept)?.kpPart;
    if (kept?.owner === owner ? kept.part === part : part === parts[0]) return;
    window.history.replaceState({ ...window.history.state, kpPart: { owner, part } }, "");
  });
  return [part, setPart] as const;
}
