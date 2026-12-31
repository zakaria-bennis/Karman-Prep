// The free questions are used, or what is left comes with Pro: the offer opens at once over the page this was started
// from, as it does for the Daily 10 (../useDailyTen.tsx), in place of a card with no price. A time trial that
// needs more questions than are left keeps its card, which says what they can still do.
import { useEffect } from "react";
import { isFewQuestions } from "@/lib/assembler/plan-limit";
import type { PortalData } from "@/lib/portal/data";
import { offersPro } from "@/lib/portal/locks";

export function useLimitOffer(
  phase: { at: string; text?: string; limit?: boolean },
  portal: PortalData | null,
  upgrade: (text: string) => void
) {
  const text =
    phase.at === "error" && phase.limit && portal && offersPro(portal.planId) ? phase.text : null;
  const offer = text && !isFewQuestions(text) ? text : null;
  useEffect(() => {
    if (offer) upgrade(offer);
    // once for each limit met: `upgrade` is a new function on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer]);
}
