// The frame around every marketing page: skip link, header, phone menu, footer and the page's behaviour
// (ShellBehaviour). Ported from the approved mock's site.js (2026-10-25). Links are plain <a> on purpose:
// each page is a full load, so the loaders follow the mock's rules exactly.
import type { CSSProperties, ReactNode } from "react";
import localFont from "next/font/local";
import { SOCIALS } from "@/lib/marketing/offer";
import { SITE } from "@/lib/marketing/site-copy";
import { WAY_BOOT } from "@/lib/gallery/way";
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import { TEXT_SIZE_BOOT } from "./text-size";
import AccountSpot from "./AccountSpot";
import { hanken } from "./hanken-font";
import { Btn } from "./parts";
import NextPages, { type NextFrom } from "./NextPages";
import { ROUTES } from "./routes";
import ShellBehaviour from "./ShellBehaviour";
import SiteValley from "./SiteValley";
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
const VALLEY_FIRST = (
  <>
    {(["day", "dusk"] as const).flatMap((hour) =>
      (["", "-tall"] as const).map((shape) => (
        <link
          key={hour + shape}
          rel="preload"
          as="image"
          href={`/valley/still-${hour}${shape}.webp`}
          media={`(orientation: ${shape ? "portrait" : "landscape"}) and ${
            hour === "day" ? "(prefers-color-scheme: light)" : "(prefers-color-scheme: dark)"
          }`}
          fetchPriority="high"
        />
      ))
    )}
  </>
);

/** The theme follows the device (founder, 8 November, replacing the dark default); the switch remembers a
 *  visitor's own choice, which then wins. Runs before paint. Without scripts the page stays dark. */
const THEME_BOOT = `try{var m=localStorage.getItem("karman-site-theme");if(m!=="dark"&&m!=="light")m=window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.getElementById("ks").dataset.mode=m}catch(e){}try{if(/[?&]type=impact(&|$)/.test(location.search))document.getElementById("ks").dataset.type="impact"}catch(e){}`;

/** Someone already signed in is a client, not a prospect (founder, 2026-11-14): the header offers their
 *  portal in place of "Sign in" and "Get started". Clerk keeps a small readable cookie that says a session
 *  exists (its value is a time, or 0 when signed out), so this is known before the page paints, with no
 *  Clerk code and no server work on the marketing pages. Every sign-up button carries its portal twin from
 *  the start (parts.tsx, Btn), so the same cookie picks it. The home page still opens for them (founder, 2026-11-14: "the homepage isn't
 *  loading"): it used to send a signed-in visitor straight to the portal, which hid the home page from
 *  anyone signed in and sent a visitor whose session had lapsed to the sign-in page. Their portal is one
 *  press away, in the header and on every sign-up button. */
const SIGNED_IN_BOOT = `try{if(/(?:^|; )__client_uat[^=]*=[1-9]/.test(document.cookie))document.getElementById("ks").dataset.in="1"}catch(e){}`;

/** Safari on an iPhone shows a press (:active) only on a page that listens for touches; React listens
 *  once it has loaded, and this does from the first paint, so a button is seen to be pressed at once. */
const PRESS_BOOT = `try{document.addEventListener("touchstart",function(){},{passive:true})}catch(e){}`;

/** Content is never left hidden. The reveals (.rv) and the rising headings (.kin) wait for ShellBehaviour to
 *  watch them; if the page's scripts have not started a few seconds in (a failed load, a very slow phone),
 *  this shows everything at once. Without scripts at all, NO_SCRIPT_REVEAL does the same. */
const REVEAL_FAILSAFE = `setTimeout(function(){var k=document.getElementById("ks");if(!k||k.classList.contains("ready"))return;k.querySelectorAll(".rv,.kin").forEach(function(e){e.classList.add("on")});k.classList.add("ready")},4000)`;
const NO_SCRIPT_REVEAL = `.ks .rv{opacity:1;transform:none}.ks .w>span{transform:none}.ks .ft-lake .k-logo{opacity:1}`;

const SUN = (
  <svg
    className="sun"
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
  >
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
  </svg>
);
const MOON = (
  <svg
    className="moon"
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinejoin="round"
  >
    <path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" />
  </svg>
);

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

/** The light and dark switch: one round button pinned to the bottom right corner of every page. */
function ThemeButton() {
  return (
    <button
      className="theme"
      type="button"
      aria-label={SITE["dark mode"]}
      title={SITE["dark mode"]}
    >
      {MOON}
      {SUN}
    </button>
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
  [
    "footer legal",
    [
      [ROUTES.terms, "footer terms"],
      [ROUTES.privacy, "footer privacy"],
      [ROUTES.refunds, "footer refunds"],
      [ROUTES.cookies, "footer cookies"],
      [ROUTES.credits, "credits link"],
    ],
  ],
];

/** "home" and "lit" are the filmed world (the home page and the pages rebuilt in its style); the others are
 *  the older pages, until each is rebuilt. */
export type SiteKind = "home" | "lit" | "inner";

export default function SitePage({
  kind,
  children,
  valley = true,
  bare = false,
  noTheme = false,
  drive = "scroll",
  className = "",
  opening,
  next,
  leave,
}: {
  /** A page the visitor drops into: the word on its way out, beside the logo (company/Gallery.tsx). */
  leave?: string;
  /** Which page this is, for the two pages it leads on to (NextPages.tsx), so none ends in a dead end. */
  next?: NextFrom;
  /** The home page's intro (home/intro/HomeIntro.tsx): drawn first, so it covers the page from the first
   *  paint and its buttons come first for a keyboard. */
  opening?: ReactNode;
  /** True for a page that is one task with nothing to wander off to (the guided intake): the logo stays,
   *  the links, the menu and the footer go. */
  bare?: boolean;
  /** Leave out the light and dark switch (the sign-up questions: nothing there but the question). */
  noTheme?: boolean;
  /** "steps" when the page flies the valley itself, one answer at a time (SiteValley). */
  drive?: "scroll" | "steps";
  kind: SiteKind;
  children: ReactNode;
  /** False when the page brings its own world in place of the valley (the sign-in pages' cabin). */
  valley?: boolean;
  /** Extra classes for the page's root. A page in the filmed world passes `litFonts` here: importing
   *  those typefaces in this file would bundle the marketing site's whole font list into the student app
   *  (the build's bundle guard catches it). */
  className?: string;
}) {
  const lit = kind === "home" || kind === "lit";
  return (
    <div
      id="ks"
      className={`ks ${hanken.variable} ${impact.variable} page-${kind} ${lit ? "lit" : ""} ${className}`}
      data-mode="dark"
      suppressHydrationWarning
    >
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: SIGNED_IN_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: PRESS_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: WAY_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: REVEAL_FAILSAFE }} />
      {/* the clouds between this page and the museum (styles/way.css) */}
      <div className="way" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      {opening}
      <noscript>
        <style>{NO_SCRIPT_REVEAL}</style>
      </noscript>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="hd">
        <a className="mark" href={ROUTES.home} aria-label={SITE.logo}>
          <KarmanLogo tone="site" />
        </a>
        {leave ? (
          <a className="leave" href={ROUTES.home}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 19V5.5M5.8 11.5 12 5.3l6.2 6.2" />
            </svg>
            {leave}
          </a>
        ) : null}
        {bare ? null : (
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
              <a key={t} href={href}>
                {SITE[t]}
              </a>
            ))}
          </nav>
          <Btn label={SITE["start free"]} href={ROUTES.start} />
        </div>
      )}
      {lit && valley ? (
        <>
          {VALLEY_FIRST}
          <SiteValley rest={kind !== "home" && drive !== "steps"} drive={drive} />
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
          <nav aria-label="Footer">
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
            <p className="ft-fine">{SITE["sat note"]}</p>
          </div>
        </footer>
      )}
      <ShellBehaviour />
    </div>
  );
}
