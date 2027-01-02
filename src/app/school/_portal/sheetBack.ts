"use client";
// Back closes the sheet that is open, as on any phone. While sheets are open there is one more entry for each in the
// tab's history, the same page again, so Back lands on the page that is there and its top sheet closes. A sheet closed
// any other way takes its entry with it, and the app hears of none of it. The admin asks about unsaved words the same
// way (src/app/admin/_portal/back.ts).
import { useEffect, type RefObject } from "react";

const MARK = "karmanSheet";
/** The ways out of the sheets open now, the top one last. */
const open: (() => void)[] = [];
/** How many entries are ours, and the page they stand over. */
let have = 0;
let page = "";
/** One of our own steps back is on its way. */
let going = false;
let soon: ReturnType<typeof setTimeout> | undefined;
let listening = false;

const depth = (): number => Number((window.history.state as Record<string, unknown>)?.[MARK]) || 0;

function onPop(e: PopStateEvent) {
  if (going) return;
  const now = depth();
  // back on an entry a link in a sheet left behind: the page is drawn, and the entry goes
  if (!have && now) return void setTimeout(() => !going && !have && depth() === now && step(now));
  if (now >= have) return;
  e.stopImmediatePropagation();
  have = now;
  open.at(-1)?.();
  // a sheet that does not close now (it is saving) has its entry back
  settle();
}

/** The history has as many of our entries as there are sheets open, a moment from now: one sheet often closes as the
 *  next opens, and React runs an effect twice in development. */
function settle() {
  clearTimeout(soon);
  soon = setTimeout(() => {
    if (going) return;
    // the page was left by a link in the sheet: its entries are behind, not here. (The router can write its own state
    // over the mark as a page is read again, so the page counts and not the mark.)
    if (have && location.pathname !== page) have = 0;
    if (open.length < have) return step(have - open.length);
    page = location.pathname;
    while (have < open.length)
      window.history.pushState({ ...window.history.state, [MARK]: ++have }, "", location.href);
  }, 0);
}

/** Back over our own entries, keeping the address as it is now. */
function step(steps: number) {
  const at = location.href;
  going = true;
  have = Math.max(0, have - steps);
  const end = () => {
    clearTimeout(late);
    window.removeEventListener("popstate", quiet, true);
    going = false;
    if (location.href !== at) window.history.replaceState(window.history.state, "", at);
    settle();
  };
  const quiet = (e: PopStateEvent) => {
    e.stopImmediatePropagation();
    end();
  };
  // where the browser never answers, the page goes on all the same
  const late = setTimeout(end, 500);
  window.addEventListener("popstate", quiet, true);
  window.history.go(-steps);
}

export function useBackCloses(on: boolean, close: RefObject<() => void>): void {
  useEffect(() => {
    if (!on) return;
    if (!listening) {
      listening = true;
      // ahead of the router, which listens further in
      window.addEventListener("popstate", onPop, true);
    }
    const me = () => close.current?.();
    open.push(me);
    settle();
    return () => {
      open.splice(open.indexOf(me), 1);
      settle();
    };
  }, [on, close]);
}
