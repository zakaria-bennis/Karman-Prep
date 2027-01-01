// On a phone Progress and Rewards show one part at a time. A refresh comes back to the part that was open, and not to
// the first: it is kept with this step of the browser, so the page opened anew from the menu starts at its first.
import { useEffect, useLayoutEffect, useState } from "react";

type Kept = { kpPart?: { owner: string; part: string } } | null;

export function useKeptPart<T extends string>(owner: string, parts: readonly T[]) {
  const [part, setPart] = useState<T>(parts[0]);
  useLayoutEffect(() => {
    const kept = (window.history.state as Kept)?.kpPart;
    const found = kept?.owner === owner && parts.find((p) => p === kept.part);
    if (found) setPart(found);
    // once, as the page opens: the server does not know it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // after every draw, since a refresh of the page's data writes the step anew
  useEffect(() => {
    const kept = (window.history.state as Kept)?.kpPart;
    if (kept?.owner === owner ? kept.part === part : part === parts[0]) return;
    window.history.replaceState({ ...window.history.state, kpPart: { owner, part } }, "");
  });
  return [part, setPart] as const;
}
