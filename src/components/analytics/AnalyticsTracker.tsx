"use client";

// ============================================================
// Page views, time on page and tracked clicks, on every page (mounted once, by ConsentGate).
//
// Time on page counts only while the tab is visible and someone has touched the page in the
// last few minutes, second by second; it is sent as `page_time` when the page changes, the
// tab is hidden or closed, or every 10 minutes on a long stay. Consent: src/lib/analytics/client.ts.
// ============================================================

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  configureAnalytics,
  flush,
  forgetVisit,
  pageNow,
  readChoice,
  recordingAllowed,
  track,
} from "@/lib/analytics/client";
import { surfaceOf } from "@/lib/analytics/shared";
import { recordPageOpen, speedEnd, speedStart } from "@/lib/analytics/speed";

const TICK_MS = 1_000;
const CHUNK_SECONDS = 600;
/** One broken page can fail without end: the first few say enough. */
const MOST_ERRORS = 5;

function idleLimitMs(path: string) {
  // A student may read one passage for a while; a marketing page is skimmed.
  return surfaceOf(path) === "portal" ? 10 * 60_000 : 5 * 60_000;
}

function ctaTarget(href: string): "sign_up" | "checkout" | "sign_in" | "portal" | null {
  let path: string;
  try {
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return null;
    path = url.pathname;
  } catch {
    return null;
  }
  // The home page's main button opens the plan questions, which end in the account.
  if (path.startsWith("/auth/sign-up") || path.startsWith("/onboarding")) return "sign_up";
  if (path.startsWith("/checkout/start")) return "checkout";
  if (path.startsWith("/auth/sign-in")) return "sign_in";
  if (path === "/portal" || surfaceOf(path) === "portal") return "portal";
  return null;
}

export default function AnalyticsTracker({ siteDefault }: { siteDefault: boolean | null }) {
  const pathname = usePathname() ?? "/";
  const page = useRef({ path: "", seconds: 0, viewed: false });
  const lastInput = useRef(0);

  // Settings first, before any event of this render.
  configureAnalytics({ siteDefault });

  /** Sends the time gathered on the current page so far. */
  const sendTime = useRef((leaving: boolean) => {
    const p = page.current;
    const seconds = Math.round(p.seconds);
    if (p.path && seconds >= 1) track("page_time", { seconds: Math.min(seconds, 1800) }, p.path);
    p.seconds = 0;
    flush(leaving);
  });

  /** The page view, once per page, as soon as recording is allowed (possibly after "Allow all"). */
  const viewIfAllowed = useRef(() => {
    const p = page.current;
    if (p.viewed || !p.path || !recordingAllowed(p.path)) return;
    p.viewed = true;
    track("page_view", undefined, p.path);
  });

  /** Another page, or another tab of the student portal, is on screen. */
  const open = useRef((path: string) => {
    if (page.current.path === path) return;
    sendTime.current(false);
    page.current = { path, seconds: 0, viewed: false };
    lastInput.current = Date.now();
    viewIfAllowed.current();
  });

  useEffect(() => open.current(pageNow(pathname)), [pathname]);

  useEffect(() => {
    recordPageOpen();
    const touch = () => {
      lastInput.current = Date.now();
    };
    const tick = window.setInterval(() => {
      const p = page.current;
      if (!p.viewed || document.visibilityState !== "visible") return;
      if (Date.now() - lastInput.current > idleLimitMs(p.path)) return;
      p.seconds += TICK_MS / 1000;
      if (p.seconds >= CHUNK_SECONDS) sendTime.current(false);
    }, TICK_MS);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") sendTime.current(true);
      else touch();
    };
    const onHide = () => {
      // speed: the checkout redirect has answered and the next page is replacing this one
      speedEnd("checkout");
      sendTime.current(true);
    };
    const onConsent = () => {
      if (readChoice() === "no") forgetVisit();
      viewIfAllowed.current();
    };
    const onTab = () => open.current(pageNow(location.pathname));
    let errors = 0;
    const onError = () => {
      if (++errors <= MOST_ERRORS) track("page_error", undefined, page.current.path);
    };
    const onClick = (ev: MouseEvent) => {
      touch();
      const el = ev.target instanceof Element ? ev.target : null;
      if (!el) return;
      const marked = el.closest<HTMLElement>("[data-track]");
      const name = marked?.dataset.track;
      if (name && /^[a-z0-9][a-z0-9_.:/-]{0,59}$/i.test(name)) {
        track("ui_click", { target: name.toLowerCase() });
      }
      const link = el.closest<HTMLAnchorElement>("a[href]");
      if (link && ctaTarget(link.href) === "checkout") speedStart("checkout");
      const to = link && surfaceOf(location.pathname) === "site" ? ctaTarget(link.href) : null;
      if (to) {
        track("cta_click", { to });
        flush(true);
      }
    };
    const events: Array<[string, EventListener]> = [
      ["keydown", touch],
      ["pointerdown", touch],
      ["scroll", touch],
      ["wheel", touch],
    ];
    for (const [name, fn] of events)
      window.addEventListener(name, fn, { passive: true, capture: true });
    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("karman:consent", onConsent);
    window.addEventListener("karman:tab", onTab);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onError);
    return () => {
      window.clearInterval(tick);
      for (const [name, fn] of events) window.removeEventListener(name, fn, { capture: true });
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("karman:consent", onConsent);
      window.removeEventListener("karman:tab", onTab);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onError);
    };
  }, []);

  return null;
}
