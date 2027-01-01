"use client";

// ============================================================
// ReplayConsentBanner — bottom slide-up banner shown to visitors
// in regulated jurisdictions (EU/EEA/UK + US-CA) on their first
// visit. Asks for explicit opt-in to session-recording (Sentry
// Replay) before any replay sampling can fire.
//
// Posture decisions (locked):
//   - Opt-in by default in EU/EEA/UK + US-CA only.
//   - Binary consent (no granular categories).
//   - Small and friendly, one big "Allow all", with "Essentials only" beside it as the real
//     way to decline (founder, 2026-11-12). A slim strip in the bottom left, with the light
//     and dark switch across from it on the right (founder, 2026-12-23); on a phone, a small
//     card. It waits until the page's opening has been scrolled past: that corner is where
//     the pages keep their own buttons, and the tall card before it lay on the guarantee.
//   - Choice persists "forever" (cookie max-age 100y) — see
//     /api/consent/route.ts.
//
// Hidden on portal and quiz screens and on the guided forms (see NO_CARD).
//
// Visibility is driven by the `ConsentState` that ConsentGate finds
// after the page loads (the cookie, else GET /api/consent): only
// renders when state === "banner_show". Once the user picks, we
// POST /api/consent (which sets the cookie) and slide the banner
// out optimistically; the next page load reads the cookie and
// skips the banner entirely.
// ============================================================

import { Fox } from "@/components/portal/Fox";
import { useEffect, useRef, useState } from "react";
import { POSTHOG, onPublicPages } from "@/lib/posthog/rules";
import { usePathname } from "next/navigation";
import "./consent.css";

/** Where the card never shows. Portal and quiz screens have a fixed Submit bar or phone tab bar at
 *  the bottom (design rule 34). The guided forms are a visitor in the middle of one task, and on a
 *  phone the card sits over their Continue or their fields (the reserve welcome's seat questions,
 *  website sweep 2026-12-09), so they are not asked there either. The marketing pages ask.
 *  Without an answer nothing is recorded: Sentry replay is not built in and would need a yes, and
 *  so does Karman's own visit counter (src/lib/analytics/client.ts). */
const NO_CARD = [
  // portal and quiz screens
  "/dashboard",
  "/learn",
  "/diagnostic",
  "/tutor",
  "/admin",
  "/school",
  "/billing",
  "/checkout",
  // guided forms: the plan finder, reserving a seat and the questions after paying, booking a call,
  // choosing a private package, signing in or up, joining a class or a family, a tutor's first step
  "/onboarding",
  "/reserve",
  "/call",
  // one screen with its message box at the foot, where the card would lie
  "/contact",
  "/private-tutoring/start",
  "/auth",
  "/join",
  "/tutors/welcome",
  "/coming-soon",
  // the museum never scrolls, so its opening is always on screen, and further in the card lies on "Leave"
  "/research",
  "/dev/onboarding",
  "/dev/registration",
];

/** The crumbs a bite throws: how far sideways, how high, how big, and which part of the cookie.
 *  Three bites take them in turn. */
const CRUMBS: [number, number, number, string][] = [
  [-13, 9, 3, "var(--kc-dough)"],
  [9, 12, 2.4, "#5b3a24"],
  [16, 6, 3.4, "var(--kc-crumb)"],
  [-7, 13, 2.6, "var(--kc-crumb)"],
  [12, 10, 3, "var(--kc-dough)"],
  [20, 5, 2.2, "#5b3a24"],
  [-16, 7, 2.8, "#5b3a24"],
  [5, 14, 3.2, "var(--kc-dough)"],
  [14, 8, 2.4, "var(--kc-crumb)"],
];

export function cardHiddenOn(pathname: string | null): boolean {
  if (!pathname) return false;
  return NO_CARD.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** The note is asked once the visitor has scrolled this share of the screen. */
const SCROLL_WAIT = 0.4;

/** True once the page's opening has been scrolled past, and on a page too short to scroll that far. */
function openingSeen(): boolean {
  if (typeof window === "undefined") return false;
  const far = window.innerHeight * SCROLL_WAIT;
  const room = document.documentElement.scrollHeight - window.innerHeight;
  return window.scrollY >= far || room < far;
}

/** Tells this browser's other tabs that the card was answered; the answer itself is the server's cookie. */
const ANSWERED = "karman:consent-answered";

interface Props {
  /** Whether the banner should render. Server-rendered to avoid
   *  a flash of the banner for visitors who don't need it. */
  show: boolean;
  /** Where users can read the full policy. */
  privacyHref?: string;
}

export default function ReplayConsentBanner({ show, privacyHref = "/cookies" }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [seen, setSeen] = useState(openingSeen);
  const pathname = usePathname();
  /** Where the keyboard was before it came to the card: it goes back there once the card is answered. */
  const before = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!show || seen) return;
    const look = () => {
      if (openingSeen()) setSeen(true);
    };
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    // the answer can arrive after the visitor has scrolled past the opening and stopped: look once now
    const once = requestAnimationFrame(look);
    return () => {
      cancelAnimationFrame(once);
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, [show, seen]);

  // answered in another tab: it goes here too
  useEffect(() => {
    const other = (e: StorageEvent) => {
      if (e.key === ANSWERED) setDismissed(true);
    };
    window.addEventListener("storage", other);
    return () => window.removeEventListener("storage", other);
  }, []);

  // the card lies over the foot of the screen: whatever the keyboard goes to stops above it
  const cardRef = useRef<HTMLDivElement>(null);
  const standing = show && seen && !dismissed && !cardHiddenOn(pathname);
  useEffect(() => {
    if (!standing || !cardRef.current) return;
    const page = document.documentElement.style;
    page.scrollPaddingBottom = `${cardRef.current.offsetHeight + 24}px`;
    // and what it went to before the card came is moved out from under it (site/live/in-sight.ts)
    dispatchEvent(new Event("karman:covered"));
    return () => {
      page.scrollPaddingBottom = "";
    };
  }, [standing]);

  if (!show || !seen || dismissed || cardHiddenOn(pathname)) return null;

  async function submit(choice: "yes" | "no") {
    // pressed with the keyboard: the buttons are switched off as it saves, which drops the place on the page
    const byKeys = !!document.activeElement?.matches(".kc :focus-visible");
    setSubmitting(true);
    try {
      const res = await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // told only by a page whose words named PostHog
        body: JSON.stringify({ choice, ...(onPublicPages(POSTHOG) ? { posthog: true } : {}) }),
      });
      // An answer that isn't OK means the choice wasn't saved (the 2026-11-08 audit found
      // signed-out visitors were refused): keep the banner up so they can try again.
      if (!res.ok) throw new Error(`consent not saved (${res.status})`);
    } catch {
      // Network failure or refusal — keep banner up so they can retry. Don't
      // silently capture; that's the whole point.
      setSubmitting(false);
      return;
    }
    // Our own visit counter (src/components/analytics) starts now if they allowed it.
    window.dispatchEvent(new Event("karman:consent"));
    try {
      window.localStorage.setItem(ANSWERED, String(Date.now()));
    } catch {
      // storage refused: the other tabs show the answer after a reload
    }
    // The cookie takes its bite and the card drops away; reduced motion skips straight to gone.
    setLeaving(true);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(
      () => {
        if (byKeys) before.current?.focus({ preventScroll: true });
        setDismissed(true);
      },
      still ? 0 : 380
    );
  }

  return (
    <div
      role="dialog"
      aria-labelledby="replay-consent-title"
      aria-describedby="replay-consent-body"
      className="kc"
      ref={cardRef}
      onFocus={(e) => {
        const from = e.relatedTarget;
        if (from instanceof HTMLElement && !e.currentTarget.contains(from)) before.current = from;
      }}
      data-leaving={leaving ? "" : undefined}
    >
      <div className="kc-top">
        {/* the fox wolfs a cookie down in three bites (consent.css) */}
        <span className="kc-eat" aria-hidden="true">
          <span className="kc-fox">
            <Fox size={50} />
            <svg className="kc-jaw" viewBox="-60 -112 120 128" width={50} height={(50 * 128) / 120}>
              <ellipse cx="0" cy="-3" rx="7" ry="6" fill="#24180F" />
              <ellipse cx="0" cy="0" rx="4" ry="2.6" fill="#F28B7E" />
            </svg>
          </span>
          <i className="kc-cookie" />
          {CRUMBS.map(([dx, up, size, color], n) => (
            <b
              key={n}
              style={
                {
                  "--k": n % 3,
                  "--dx": `${dx}px`,
                  "--up": `${up}px`,
                  "--s": `${size}px`,
                  "--c": color,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
        <div>
          <h2 id="replay-consent-title">Cookie Monster would be so disappointed</h2>
          <p id="replay-consent-body">
            {/* a small screen keeps the first and the last word of it, so the card stays low */}
            Ours have zero chocolate chips.{" "}
            {/* PostHog is named exactly when it may run (lib/posthog/rules.ts) */}
            {onPublicPages(POSTHOG) ? (
              <>
                We never sell your data. If you allow it, a company called PostHog helps us see
                where the site is hard to use, with everything you type hidden.{" "}
              </>
            ) : (
              <>
                <span className="kc-more">
                  They just help us make Karman Prep better for every student.{" "}
                </span>
                We never share, lend or sell your data.{" "}
                <span className="kc-more">No matter what. </span>
              </>
            )}
            <a href={privacyHref}>Details</a>
          </p>
        </div>
      </div>
      <div className="kc-acts">
        <button type="button" className="kc-go" onClick={() => submit("yes")} disabled={submitting}>
          Allow all
        </button>
        <button
          type="button"
          className="kc-less"
          onClick={() => submit("no")}
          disabled={submitting}
        >
          Essentials only
        </button>
      </div>
    </div>
  );
}
