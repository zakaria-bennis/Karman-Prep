"use client";

// Words typed in an old tool and not saved yet. Whatever would take them away asks first: a link, the browser's Back, a
// tab of the page, its own Cancel. The field says it holds some (useUnsaved), the page draws the question once (useAskBeforeLeaving), and a
// button that takes them away goes through leaving(). Closing or reloading the tab asks in the browser's own words.
import { useEffect, type ReactNode } from "react";
import { dropLeftover, freeBack, freeBackSoon, guardBack } from "./back";
import { useSure } from "./sure";

/** The fields that hold words not saved. */
const holding = new Set<object>();
let ask: (() => Promise<boolean>) | null = null;

const stay = (e: BeforeUnloadEvent) => e.preventDefault();
function hold(field: object, holds: boolean) {
  if (holds) holding.add(field);
  else holding.delete(field);
  watch();
}
function watch() {
  if (holding.size) window.addEventListener("beforeunload", stay);
  else window.removeEventListener("beforeunload", stay);
  if (holding.size && ask) guardBack(askBack);
  else freeBackSoon();
}
/** Asked by Back. After a yes the page goes, and the browser has nothing left to ask. */
const askBack = async () => {
  const yes = !ask || (await ask());
  if (yes) window.removeEventListener("beforeunload", stay);
  return yes;
};

/** While `dirty`, this field holds words that are saved nowhere. */
export function useUnsaved(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const field = {};
    hold(field, true);
    return () => hold(field, false);
  }, [dirty]);
}

/** Does `go` at once when nothing is lost by it, and otherwise only after a yes. `away`: it opens another page, which
 *  takes every field along. */
export function leaving(go: () => void, away = false): void {
  if (!holding.size || !ask) return go();
  void ask().then(async (yes) => {
    if (!yes) return;
    // first, so that Back from where he goes comes straight here
    await freeBack();
    go();
    // another field may hold words still. On the way to another page this one stands a moment longer: guarded again
    // now, its extra step would be left behind, and the first Back would do nothing. Should he stay, typing guards it.
    const again = () => holding.size && watch();
    if (away) window.addEventListener("input", () => setTimeout(again, 0), { once: true });
    else setTimeout(again, 0);
  });
}

/** For the page that holds such fields: draw `sheet` once. Its links ask too. */
export function useAskBeforeLeaving(): { sheet: ReactNode; asking: boolean } {
  const { sure, sheet, asking } = useSure();
  useEffect(() => {
    const mine = () =>
      sure({
        title: "Throw away what you typed?",
        say: "It is not saved yet.",
        yes: "Throw it away",
      });
    ask = mine;
    if (holding.size) watch();
    else dropLeftover();
    let again: Element | null = null;
    // before the link itself hears it
    const press = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!link || !holding.size || link === again) return;
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if ((link as HTMLAnchorElement).target === "_blank") return;
      e.preventDefault();
      e.stopPropagation();
      leaving(() => {
        window.removeEventListener("beforeunload", stay);
        again = link;
        (link as HTMLElement).click();
        again = null;
      }, true);
    };
    window.addEventListener("click", press, true);
    return () => {
      window.removeEventListener("click", press, true);
      if (ask === mine) ask = null;
    };
  }, [sure]);
  return { sheet, asking };
}
