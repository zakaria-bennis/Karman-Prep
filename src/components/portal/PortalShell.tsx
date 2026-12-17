"use client";

/*
 * The shell of the tutor plan's welcome page (/tutors/welcome), its only user; the portals have
 * their own shells. The landscape fills the screen; a plain bar holds the logo, where the website
 * keeps it, and "Sign out" (founder, 2026-12-17: no switch, no account menu, no rail); the page
 * heading types itself in; the content goes in a tinted box (<Panel>). The page wears the light
 * or dark mode the visitor last chose in the portal.
 */
import { MODE_KEY as PORTAL_MODE_KEY } from "@/lib/themes/portal-mode";
import "./portal.css";
import "./portal-content.css";
import "./portal-lit.css";
import { useClerk } from "@clerk/nextjs";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MOTION_KEY, PREFERS_STILL_JS, STILL_ATTR, prefersStill } from "@/lib/painting/motion";
import { choosePainting, type PaintingChoice } from "@/lib/painting/schedule";
import { useServerPass } from "@/components/portal-kit/KeptModeScript";
import { portalFontVars } from "./fonts";
import Greeting from "./Greeting";
import { pickGreeting } from "./greetings";
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import PaintedBackdrop, { COLORS_KEY, PAINTED_IN_KEY } from "./PaintedBackdrop";
import PortalFlight from "./PortalFlight";
import { daysUntil } from "@/lib/dates/test-day";

export interface PortalShellProps {
  children: ReactNode;
  /** The page heading. Without it, a rotating greeting for the hour is typed in. */
  title?: string;
  /** First name, for the greeting. */
  name?: string | null;
  /** The SAT date (ISO), for the milestone greetings at 100, 60, 30, 14 and 7 days. */
  satDate?: string | null;
}

/** Which look the portals wear: the home page's ("lit", the default) or the painted look of
 *  2026-11-08 ("painted"), for comparison until the founder picks (portal-lit.css). */
const LOOK_KEY = "karman-portal-look";
/** Day or night: the portal's kept choice (portal-mode.ts), never the website's own switch. */
const MODE_KEY = PORTAL_MODE_KEY;

/*
 * Runs while the HTML is parsed, before the first paint: marks Reduce motion on the root; if the
 * opening will play, the box waits for it; and the last colors of today's painting apply at once. If the opening never starts,
 * the box shows anyway after six seconds.
 */
const BOOT = `(function(){try{var r=document.documentElement,q=location.search.match(/[?&]look=(lit|painted)(&|$)/),k;if(q)localStorage.setItem("${LOOK_KEY}",q[1]);k=localStorage.getItem("${LOOK_KEY}");if(k==="painted")r.setAttribute("data-kp-look","painted");else r.removeAttribute("data-kp-look");var t=localStorage.getItem("${MODE_KEY}");r.setAttribute("data-kp-mode",t==="light"?"light":"dark")}catch(e){}try{var r=document.documentElement,m=${PREFERS_STILL_JS};if(localStorage.getItem("${MOTION_KEY}")==="still")r.setAttribute("${STILL_ATTR}","");var s=sessionStorage.getItem("${PAINTED_IN_KEY}");if(!m&&(!s||/[?&]paint-in=1/.test(location.search))){r.setAttribute("data-paint-opening","");setTimeout(function(){r.removeAttribute("data-paint-opening")},6000)}var d=new Date(),h=d.getHours(),b=h>=22||h<5?"night":h<11?"morning":h<17?"day":"evening",c=JSON.parse(localStorage.getItem("${COLORS_KEY}")||"null");if(c&&c.k===d.toDateString()+":"+b){r.style.setProperty("--hue",c.hue);r.style.setProperty("--hs",c.sat+"%");r.style.setProperty("--accent",c.accent)}}catch(e){}})();`;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function PortalShell({ children, title, name, satDate }: PortalShellProps) {
  const clerk = useClerk();
  const [choice, setChoice] = useState<PaintingChoice | null>(null);
  const [heading, setHeading] = useState<string | null>(null);
  const [typeMs, setTypeMs] = useState<number | null>(null);
  const [tone, setTone] = useState<"light" | "dark" | null>(null);
  const [opening, setOpening] = useState(false);
  /* The home page's look (the default) flies its landscape; ?look=painted keeps the painting. */
  const [lit, setLit] = useState(false);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverPass = useServerPass();

  /* Decide the painting, and whether the opening plays, before the first client paint. */
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-kp-look") !== "painted") {
      /* The landscape has no opening to wait for: the page shows at once. */
      root.removeAttribute("data-paint-opening");
      setLit(true);
      setHeading(title ?? pickGreeting(new Date(), name, daysUntil(satDate)));
      return;
    }
    const dev = process.env.NODE_ENV !== "production";
    const picked = choosePainting(new Date(), window.location.search, dev);
    let willOpen = root.hasAttribute("data-paint-opening");
    if (!willOpen && picked.replay) {
      root.setAttribute("data-paint-opening", "");
      willOpen = true;
    }
    if (!willOpen) {
      try {
        const reduce = prefersStill();
        if (!reduce && !sessionStorage.getItem(PAINTED_IN_KEY)) {
          root.setAttribute("data-paint-opening", "");
          willOpen = true;
        }
      } catch {
        /* storage blocked: no opening */
      }
    }
    setOpening(willOpen);
    setChoice(picked);
    if (!willOpen) setHeading(title ?? pickGreeting(new Date(), name, daysUntil(satDate)));
    /* If the painting never starts, show the page anyway. */
    if (willOpen) safety.current = setTimeout(() => finishOpening(false), 4000);
    return () => {
      if (safety.current) clearTimeout(safety.current);
    };
    // The painting is chosen once per mount; the heading follows `title` below.
  }, []);

  /* A new page title types in again. */
  useEffect(() => {
    if (title && (choice || lit) && !opening) setHeading(title);
  }, [title, choice, lit, opening]);

  function finishOpening(slide: boolean) {
    const root = document.documentElement;
    if (!root.hasAttribute("data-paint-opening")) return;
    root.removeAttribute("data-paint-opening");
    if (slide && !prefersStill()) {
      document.querySelectorAll(".kp-panel").forEach((el) => el.setAttribute("data-arrive", ""));
    }
    setOpening(false);
    setHeading((h) => h ?? title ?? pickGreeting(new Date(), name, daysUntil(satDate)));
  }

  const events = useMemo(
    () => ({
      onPaintStart: (ms: number) => {
        /* The painting started: wait for it, with a second of grace. */
        if (safety.current) clearTimeout(safety.current);
        safety.current = setTimeout(() => finishOpening(false), ms + 1000);
        setTypeMs(ms);
        setHeading(title ?? pickGreeting(new Date(), name, daysUntil(satDate)));
      },
      onReady: () => finishOpening(true),
      onTone: setTone,
    }),
    // finishOpening only reads stable values and the DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [title, name, satDate]
  );

  return (
    <div className={`kp-shell ${portalFontVars}`} data-picture={tone ?? undefined}>
      {serverPass && <script dangerouslySetInnerHTML={{ __html: BOOT }} />}
      <a className="kp-skip" href="#portal-main">
        Skip to content
      </a>
      {lit ? (
        <PortalFlight />
      ) : choice ? (
        <PaintedBackdrop choice={choice} events={events} />
      ) : (
        <div className="kp-backdrop" aria-hidden="true" />
      )}
      <header className="kp-bar" data-paint-keepout="">
        <KarmanLogo tone="portal" />
        <button
          className="kp-out"
          type="button"
          onClick={() => void clerk.signOut({ redirectUrl: "/" })}
        >
          Sign out
        </button>
      </header>
      <main className="kp-main" id="portal-main" tabIndex={-1}>
        <div className="kp-col">
          <header className="kp-top" data-paint-keepout="">
            <Greeting text={heading} totalMs={opening ? typeMs : null} />
          </header>
          {children}
        </div>
      </main>
      {choice && (
        <p className="kp-credit" aria-hidden="true">
          {choice.title} · Painted by Karman
        </p>
      )}
    </div>
  );
}
