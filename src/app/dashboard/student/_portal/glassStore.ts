// The student's glass tint on the page (src/lib/portal/glass-tints.ts). The portal's frame puts the
// tint that is on onto the root, where the quiz's glass reads it, and takes it off again on leaving.
// A tint bought in this visit is remembered here until the page is next drawn from the account, so
// it can be picked at once.
import { useEffect } from "react";
import {
  TINT_VARS,
  activeTint,
  tintPassKey,
  tintVars,
  type TintId,
} from "@/lib/portal/glass-tints";

const bought = new Set<TintId>();

export const markBought = (id: TintId) => void bought.add(id);

/** The passes the account holds, with the tints bought in this visit. */
export function heldWith(passes: Readonly<Record<string, number>> | null | undefined) {
  const held: Record<string, number> = { ...(passes ?? {}) };
  for (const id of bought) held[tintPassKey(id)] = 1;
  return held;
}

/** Keeps the root's glass the student's pick, when it is theirs. */
export function useGlassTint(
  pick: unknown,
  passes: Readonly<Record<string, number>> | null | undefined
) {
  useEffect(() => {
    const root = document.documentElement;
    const vars = tintVars(activeTint(pick, heldWith(passes)));
    for (const name of TINT_VARS) {
      if (name in vars) root.style.setProperty(name, vars[name]);
      else root.style.removeProperty(name);
    }
    return () => TINT_VARS.forEach((name) => root.style.removeProperty(name));
  }, [pick, passes]);
}
