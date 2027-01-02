// The frame around every marketing page: skip link, header, phone menu, footer and the page's behaviour
// (ShellBehaviour). Ported from the approved mock's site.js (2026-10-25). Links are plain <a> on purpose:
// each page is a full load, so the loaders follow the mock's rules exactly.
import type { CSSProperties, ReactNode } from "react";
import localFont from "next/font/local";
import { SOCIALS } from "@/lib/marketing/offer";
import { SITE } from "@/lib/marketing/site-copy";
import { FILE_OF } from "@/lib/valley/village/way";
import { EARLY_TAPS_BOOT } from "@/lib/perf/early-taps";
import { WAY_BOOT, WAY_PLACE } from "@/lib/gallery/way";
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import { SunMoonSwitch } from "@/components/shared/SunMoonSwitch";
import { TEXT_SIZE_BOOT } from "./text-size";
import AccountSpot from "./AccountSpot";
import { hanken } from "./hanken-font";
import { askYoungSerif } from "@/app/fonts/young-serif";
import { Btn } from "./parts";
import NextPages, { type NextFrom } from "./NextPages";
import { NEXT_PAGE_RULES } from "./next-page";
import { SESSION_COOKIE } from "@/lib/auth/open-pages";
import { ROUTES } from "./routes";
import ShellBehaviour from "./ShellBehaviour";
import SiteValley from "./SiteValley";
import { arriveBoot } from "./arrive";
import SiteTouches from "./SiteTouches";

/** The Impact-style headline face, on trial: only pages opened with ?type=impact use it (film.css). */
const impact = localFont({
  src: "../../app/fonts/web/anton-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-impact",
  display: "swap",
  preload: false,
});

/** The valley's photograph for this screen and this hour (SiteValley.module.css), asked for with the page: found
 *  in the styles alone it came a second after the words, and the fog lifted off an empty sky. */
const valleyFirst = (still: string) => (
  <>
    {(["day", "dusk"] as const).flatMap((hour) =>
      (["", "-tall"] as const).map((shape) => (
        <link
          key={hour + shape}
          rel="preload"
          as="image"
          href={`/valley/${still}-${hour}${shape}.webp`}
          media={`(orientation: ${shape ? "portrait" : "landscape"}) and ${
            hour === "day" ? "(prefers-color-scheme: light)" : "(prefers-color-scheme: dark)"
          }`}
          fetchPriority="high"
        />
      ))
    )}
  </>
);

/** The preloads above go by the device's light or dark, the only thing known before any script runs. A visitor who
 *  picked the other one on the switch is shown the other photograph (THEME_BOOT sets the mode first), so this asks
 *  for that one at once, at the same priority: found in the styles alone it came late on a slow connection, and the
 *  valley's colour stood empty meanwhile (tester's report, 2026-12-26). Only then is a second photograph fetched. */
const valleyBoot = (still: string) =>
  `try{var k=document.getElementById("ks").dataset.mode,d=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";if(k!==d){var l=document.createElement("link");l.rel="preload";l.as="image";l.fetchPriority="high";l.href="/valley/${still}-"+(k==="light"?"day":"dusk")+(matchMedia("(orientation: portrait)").matches?"-tall":"")+".webp";document.head.appendChild(l)}}catch(e){}`;

/** The server draws the switch as "on" (dark), because the page is dark without scripts. This sets what it says to a
 *  screen reader to the mode the page really opened in, before the page's own script has loaded; ShellBehaviour
 *  keeps it from then on. */
const SWITCH_BOOT = `try{document.currentScript.previousElementSibling.setAttribute("aria-checked",String(document.getElementById("ks").dataset.mode==="dark"))}catch(e){}`;

/** The theme follows the device (founder, 8 November, replacing the dark default); the switch remembers a
 *  visitor's own choice, which then wins. Runs before paint. Without scripts the page stays dark. Where the browser
 *  keeps nothing (storage blocked), reading the choice fails: the page still follows the device, where it used to
 *  stay dark whatever the device said (theme-switch.spec.ts). It also marks the page as standing at its top (data-top,
 *  ShellBehaviour.tsx). */
export const THEME_BOOT = `(function(){var m;try{m=localStorage.getItem("karman-site-theme")}catch(e){}try{if(m!=="dark"&&m!=="light")m=window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";var k=document.getElementById("ks");k.dataset.mode=m;k.dataset.top=""}catch(e){}})();try{if(/[?&]type=impact(&|$)/.test(location.search))document.getElementById("ks").dataset.type="impact"}catch(e){}`;

/** Someone already signed in is a client, not a prospect (founder, 2026-11-14): the header offers their
 *  portal in place of "Sign in" and "Get started". Clerk keeps a small readable cookie that says a session
 *  exists (its value is a time, or 0 when signed out), so this is known before the page paints, with no
 *  Clerk code and no server work on the marketing pages. Every sign-up button carries its portal twin from
 *  the start (parts.tsx, Btn), so the same cookie picks it. The home page still opens for them (founder, 2026-11-14: "the homepage isn't
 *  loading"): it used to send a signed-in visitor straight to the portal, which hid the home page from
 *  anyone signed in and sent a visitor whose session had lapsed to the sign-in page. Their portal is one
 *  press away, in the header and on every sign-up button. */
const SIGNED_IN_BOOT = `try{if(/${SESSION_COOKIE.source}/.test(document.cookie))document.getElementById("ks").dataset.in="1"}catch(e){}`;

/** Safari on an iPhone shows a press (:active) only on a page that listens for touches; React listens
 *  once it has loaded, and this does from the first paint, so a button is seen to be pressed at once. */
const PRESS_BOOT = `try{document.addEventListener("touchstart",function(){},{passive:true})}catch(e){}`;

/** Content is never left hidden. The reveals (.rv) and the rising headings (.kin) wait for ShellBehaviour to
 *  watch them; if the page's scripts have not started a few seconds in (a failed load, a very slow phone),
 *  this shows everything at once. Without scripts at all, NO_SCRIPT_REVEAL does the same. */
const REVEAL_FAILSAFE = `setTimeout(function(){var k=document.getElementById("ks");if(!k||k.classList.contains("ready"))return;k.querySelectorAll(".rv,.kin").forEach(function(e){e.classList.add("on")});k.classList.add("ready")},4000)`;
const NO_SCRIPT_REVEAL = `.ks .rv{opacity:1;transform:none}.ks .w>span{transform:none}.ks .ft-lake .k-logo{opacity:1}`;

/** Each platform's own mark, drawn small. */
const SOCIAL_MARK: Record<keyof typeof SOCIALS, ReactNode> = {
  facebook: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M13.6 21v-7.2h2.4l.4-3h-2.800V8.900c0-.9.3-1.5 1.5-1.500h1.500V4.700c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.800v2.400H8.300v3h2.400V21z"
      />
    </svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9">
      <rect x="4" y="4" width="16" height="16" rx="4.6" />
      <circle cx="12" cy="12" r="3.7" />
      <circle cx="16.7" cy="7.3" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  ),
  tiktok: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M14.2 3.500h2.700c.2 1.9 1.3 3.2 3.1 3.400v2.800c-1.2 0-2.2-.3-3.1-.9v6.100a5.3 5.3 0 1 1-5.3-5.300c.3 0 .6 0 .9.1v2.900a2.5 2.5 0 1 0 1.7 2.400z"
      />
    </svg>
  ),
  youtube: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.3 8a2.6 2.6 0 0 0-1.8-1.800C17.9 5.7 12 5.7 12 5.700s-5.9 0-7.5.5A2.6 2.6 0 0 0 2.7 8C2.3 9.6 2.3 12 2.3 12s0 2.4.4 4a2.6 2.6 0 0 0 1.8 1.800c1.6.5 7.5.5 7.5.5s5.9 0 7.5-.5a2.6 2.6 0 0 0 1.8-1.800c.4-1.6.4-4 .4-4s0-2.4-.4-4zM10.1 15V9l5.1 3z"
      />
    </svg>
  ),
};

/** The light and dark button, in the bottom right corner of every page, so the top bar holds only the ways through the
 *  site (founder, 2026-12-29). ShellBehaviour presses it. */
function ThemeButton() {
  return (
    <>
      <SunMoonSwitch className="theme" aria-label={SITE["dark mode"]} suppressHydrationWarning />
      <script dangerouslySetInnerHTML={{ __html: SWITCH_BOOT }} />
    </>
  );
}

const MENU: [string, string][] = [
  [ROUTES.program, "program link"],
  [ROUTES.private, "private link"],
  [ROUTES.pricing, "pricing link"],
  [ROUTES.guarantee, "guarantee link"],
  [ROUTES.about, "about link"],
  [ROUTES.faq, "faq link"],
  [ROUTES.signIn, "sign in link"],
];

const FOOTER: [string, [string, string][]][] = [
  [
    "footer programs",
    [
      [ROUTES.program, "program link"],
      [ROUTES.private, "private link"],
      [ROUTES.pricing, "pricing link"],
      [ROUTES.schools, "schools link"],
      [ROUTES.tutors, "tutors link"],
    ],
  ],
  [
    "footer guides",
    [
      [ROUTES.freeTest, "free test link"],
      [ROUTES.collegeScores, "college scores link"],
    ],
  ],
  [
    "footer company",
    [
      [ROUTES.guarantee, "guarantee link"],
      [ROUTES.about, "footer about"],
      [ROUTES.research, "research link"],
      [ROUTES.teach, "teach link"],
    ],
  ],
  [
    "footer help",
    [
      [ROUTES.faq, "faq link"],
      [ROUTES.contact, "contact link"],
      [ROUTES.call, "footer call"],
      [ROUTES.signIn, "sign in link"],
    ],
  ],
];

/** The rules, on one small line at the very bottom. */
const LEGAL: [string, string][] = [
  [ROUTES.terms, "footer terms"],
  [ROUTES.privacy, "footer privacy"],
  [ROUTES.refunds, "footer refunds"],
  [ROUTES.cookies, "footer cookies"],
];

/** "home" and "lit" are the filmed world (the home page and the pages rebuilt in its style); the others are
 *  the older pages, until each is rebuilt. */
export type SiteKind = "home" | "lit" | "inner";

export default function SitePage({
  kind,
  children,
  visit,
  bare = false,
  corner = null,
  noTheme = false,
  drive = "scroll",
  className = "",
  opening,
  next,
}: {
  /** Which page this is, for the two pages it leads on to (NextPages.tsx), so none ends in a dead end. */
  next?: NextFrom;
  /** The home page's intro (home/intro/HomeIntro.tsx): drawn first, so it covers the page from the first
   *  paint and its buttons come first for a keyboard. */
  opening?: ReactNode;
  /** True for a page that is one task with nothing to wander off to (the guided intake): the logo stays,
   *  the links, the menu and the footer go. */
  bare?: boolean;
  /** What a bare page keeps in the top right corner, where the links were: "Sign out" on the tutor's welcome. */
  corner?: ReactNode;
  /** Leave out the light and dark button (the sign-up questions: nothing there but the question). */
  noTheme?: boolean;
  /** "steps" when the page flies the valley itself, one answer at a time (SiteValley). */
  drive?: "scroll" | "steps";
  kind: SiteKind;
  children: ReactNode;
  /** The sign-in or sign-up page: the camera comes down to our cabin. "desk": the room itself (SiteValley). */
  visit?: "in" | "up" | "desk";
  /** Extra classes for the page's root. A page in the filmed world passes `litFonts` here: importing
   *  those typefaces in this file would bundle the marketing site's whole font list into the student app
   *  (the build's bundle guard catches it). */
  className?: string;
}) {
  const lit = kind === "home" || kind === "lit";
  if (lit) askYoungSerif();
  /* the first photograph: the valley, or the room for a page that begins in it */
  const still = visit === "desk" ? "village/still-desk" : "still";
  return (
    <div
      id="ks"
      className={`ks ${hanken.variable} ${impact.variable} page-${kind} ${lit ? "lit" : ""} ${className}`}
      data-mode="dark"
      suppressHydrationWarning
    >
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: EARLY_TAPS_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: SIGNED_IN_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: PRESS_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: WAY_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: REVEAL_FAILSAFE }} />
      {/* the next page is fetched while its link is pointed at (next-page.ts) */}
      <script type="speculationrules" dangerouslySetInnerHTML={{ __html: NEXT_PAGE_RULES }} />
      {opening}
      <noscript>
        <style>{NO_SCRIPT_REVEAL}</style>
        <p className="no-js">
          JavaScript is switched off in this browser. You can read this page, but to fill in a form,
          please switch JavaScript on.
        </p>
      </noscript>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="hd">
        <a className="mark" href={ROUTES.home} aria-label={SITE.logo}>
          <KarmanLogo tone="site" />
        </a>
        {bare ? (
          corner
        ) : (
          <nav aria-label="Main">
            <a className="nl" href={ROUTES.program}>
              {SITE["program link"]}
            </a>
            <a className="nl nl-wide" href={ROUTES.guarantee}>
              {SITE["guarantee link"]}
            </a>
            <a className="nl" href={ROUTES.private}>
              {SITE["private link"]}
            </a>
            <a className="nl" href={ROUTES.pricing}>
              {SITE["pricing link"]}
            </a>
            <a className="nl si when-out" href={ROUTES.signIn}>
              {SITE["sign in link"]}
            </a>
            <a className="cta when-out" href={ROUTES.signUp}>
              {SITE["sign up link"]}
            </a>
            <AccountSpot label={SITE["portal link"]} />
            <button className="menu" type="button" aria-expanded="false" aria-controls="menu">
              <span>{SITE.menu}</span>
              <i aria-hidden="true" />
            </button>
          </nav>
        )}
      </header>
      {bare ? null : (
        <div className="sheet" id="menu" hidden>
          <nav aria-label="Menu links">
            {MENU.map(([href, t]) => (
              <a key={t} href={href} className={href === ROUTES.signIn ? "when-out" : undefined}>
                {SITE[t]}
              </a>
            ))}
          </nav>
          <Btn label={SITE["start free"]} href={ROUTES.start} />
        </div>
      )}
      {lit ? (
        <>
          {valleyFirst(still)}
          <script dangerouslySetInnerHTML={{ __html: valleyBoot(still) }} />
          {visit ? (
            <>
              <script dangerouslySetInnerHTML={{ __html: arriveBoot(visit) }} />
              {/* a megabyte: on a phone it comes after the form's own scripts (SiteValley.tsx asks for it) */}
              <link
                rel="preload"
                as="fetch"
                media="(min-width: 768px)"
                data-cabin=""
                href={`/valley/village/${FILE_OF[visit]}.bin`}
                crossOrigin=""
              />
              <SiteValley visit={visit} />
            </>
          ) : (
            <SiteValley rest={kind !== "home" && drive !== "steps"} drive={drive} />
          )}
        </>
      ) : null}
      {lit ? <SiteTouches /> : null}
      <main id="main">
        {children}
        {next ? <NextPages from={next} /> : null}
      </main>
      {noTheme ? null : <ThemeButton />}
      {bare ? null : (
        <footer className="ft">
          <nav className="ft-cols" aria-label="Footer">
            {FOOTER.map(([h, links], i) => (
              <div className="col rv" key={h} style={{ "--d": `${i * 0.12}s` } as CSSProperties}>
                <p className="h">{SITE[h]}</p>
                {links.map(([href, t]) => (
                  <a key={t} href={href}>
                    {SITE[t]}
                  </a>
                ))}
              </div>
            ))}
          </nav>
          {/* room for the word that stands in the lake (SiteValley); the drawn logo shows only where the
              lake cannot be drawn */}
          <div className="ft-lake">
            <KarmanLogo tone="site" />
            {/* its letters give off heat, like the solid ones: a tight edge of light around each (foot.css) */}
            <svg width="0" height="0" aria-hidden="true" focusable="false">
              <filter id="ft-lit" colorInterpolationFilters="sRGB">
                <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="near" />
                <feFlood floodColor="#ffb04a" floodOpacity="0.33" />
                <feComposite in2="near" operator="in" result="edge" />
                <feMerge>
                  <feMergeNode in="edge" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </svg>
          </div>
          <div className="ft-base">
            <span className="ft-social">
              {(Object.keys(SOCIALS) as (keyof typeof SOCIALS)[]).map((k) => (
                <a key={k} href={SOCIALS[k]} rel="noopener" aria-label={SITE[`${k} link`]}>
                  {SOCIAL_MARK[k]}
                </a>
              ))}
            </span>
            {lit ? (
              <button className="motion" type="button">
                {SITE.pause}
              </button>
            ) : null}
            <nav className="ft-legal" aria-label={SITE["footer legal"]}>
              {LEGAL.map(([href, t]) => (
                <a key={t} href={href}>
                  {SITE[t]}
                </a>
              ))}
            </nav>
            <p className="ft-fine">{SITE["sat note"]}</p>
          </div>
        </footer>
      )}
      <script dangerouslySetInnerHTML={{ __html: WAY_PLACE }} />
      <ShellBehaviour />
    </div>
  );
}
