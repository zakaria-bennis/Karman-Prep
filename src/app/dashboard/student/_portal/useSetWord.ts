// What a skill's Start says: Start, or Upgrade once Free's questions are used up, as the Daily 10 on Today says it,
// so no button promises a set and opens an offer. A set half done says Keep going, as on Today.
import type { Begun } from "@/lib/portal/begun";
import { isLocked } from "@/lib/portal/locks";
import { SKILLS72 } from "@/lib/skills/ids72";
import { usePortalData } from "./portalData";
import { askUpgrade } from "./upgradeStore";

export type SetWord = {
  word: "Start" | "Keep going" | "Upgrade";
  label: string;
  out: boolean;
  begun?: Begun;
};

export function useSetWord(): (skill: string) => SetWord {
  const data = usePortalData();
  const none = !!data?.access && isLocked("questions", data.planId, data.access);
  return (skill) => {
    const begun = data?.begun?.[`set:${SKILLS72.find((s) => s.name === skill)?.id}`];
    const out = none && !begun?.finishes;
    if (out) return { word: "Upgrade", label: `Upgrade for ${skill}`, out };
    return begun
      ? { word: "Keep going", label: `Keep going with ${skill}`, out, begun }
      : { word: "Start", label: `Start ${skill}`, out };
  };
}

/** The offer a used-up set opens in place of the quiz. */
export const askForSets = () => askUpgrade("questions");
