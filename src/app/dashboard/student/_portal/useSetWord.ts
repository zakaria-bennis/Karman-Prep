// What a skill's Start says: Start, or Upgrade once Free's questions are used up, as the Daily 10 on Today says it,
// so no button promises a set and opens an offer. A set half done that can still be finished keeps its Start.
import { isLocked } from "@/lib/portal/locks";
import { SKILLS72 } from "@/lib/skills/ids72";
import { usePortalData } from "./portalData";
import { askUpgrade } from "./upgradeStore";

export type SetWord = { word: "Start" | "Upgrade"; label: string; out: boolean };

export function useSetWord(): (skill: string) => SetWord {
  const data = usePortalData();
  const none = !!data?.access && isLocked("questions", data.planId, data.access);
  return (skill) => {
    const id = none ? SKILLS72.find((s) => s.name === skill)?.id : undefined;
    const out = none && !data?.begun?.[`set:${id}`]?.finishes;
    return out
      ? { word: "Upgrade", label: `Upgrade for ${skill}`, out }
      : { word: "Start", label: `Start ${skill}`, out };
  };
}

/** The offer a used-up set opens in place of the quiz. */
export const askForSets = () => askUpgrade("questions");
