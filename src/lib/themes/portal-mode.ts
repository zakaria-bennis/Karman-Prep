// Light or dark: one choice for every signed-in screen (founder, 2026-12-05: "if your portal is set to
// dark mode, then your portal is set to dark mode"). The choice is the student's own, kept with their
// account (Settings, Display); each portal copies it to this browser's `karman-portal-mode` every time
// it shows (useMode in useShellEffects.ts), so the screens outside the portal (the exam list, an exam,
// a quiz, onboarding) read the same choice before they paint. With nothing kept, the signed-in screens
// are dark (founder, 2026-11-18).
//
// The public website keeps its own choice in `karman-site-theme` (its switch, ShellBehaviour.tsx) and
// follows the device until one is made. The two are apart on purpose: a press of "light" on the website
// must never turn a dark portal or quiz light (founder, 2026-12-05: opening a practice flipped him to
// light). The portal's choice is copied to the website's key too, so the website follows the student.

import { PLACE_ATTR, PLACE_NAMES, PLACE_OF, STILLS } from "@/lib/places/today";

/** This browser's copy of the portal's light or dark choice ("dark" or "light"). */
export const MODE_KEY = "karman-portal-mode";
/** The public website's own light or dark choice. */
export const SITE_KEY = "karman-site-theme";
/** Settings, Reduce motion, kept in this browser (lib/painting/motion.ts, MOTION_KEY). */
const STILL_KEY = "karman-motion";

/** The signed-in screens, as a regular expression source for the boot scripts and as a test. */
export const APP_PATHS =
  "^/(dashboard|learn|tutor|school|admin|onboarding|portal|appearance|join|checkout)(/|$)";

export const isAppPath = (path: string) => new RegExp(APP_PATHS).test(path);

/** The kept choice: on a signed-in screen the portal's (dark when none is kept), on the website the
 *  website's own (null when none is kept). */
export function keptMode(path: string): "dark" | "light" | null {
  const app = isAppPath(path);
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(app ? MODE_KEY : SITE_KEY);
  } catch {
    /* storage blocked: as if nothing were kept */
  }
  if (kept === "dark" || kept === "light") return kept;
  return app ? "dark" : null;
}

/** Keeps a portal's choice in this browser for the screens outside the portal, and for the website.
 *  `opened`: no switch was pressed, a portal only opened in this look. Dark is how it opens for somebody who never
 *  chose, so that alone does not turn the website dark. */
export function keepMode(dark: boolean, opened = false) {
  try {
    const now = dark ? "dark" : "light";
    const was = localStorage.getItem(MODE_KEY);
    localStorage.setItem(MODE_KEY, now);
    if (opened && dark && was !== "light" && localStorage.getItem(SITE_KEY) === null) return;
    localStorage.setItem(SITE_KEY, now);
  } catch {
    /* a private window may not keep it: those screens are then dark */
  }
}

/** Gives the palette (`data-theme`, `.dark`) the darkness of the light or dark choice, as the boot
 *  script does before paint, for a screen reached without a page load. */
export function matchPalette(dark: boolean) {
  const root = document.documentElement;
  if (root.classList.contains("dark") === dark) return;
  root.dataset.theme = dark ? "observatory" : "ivory";
  root.classList.toggle("dark", dark);
}

/**
 * The first thing inside a portal's root (parent, tutor, school, admin), run as the HTML is parsed:
 * the server cannot know a choice kept in this browser, so it draws the root dark; this gives the root
 * (`data-mode`) the kept choice before the first paint, as the head script gave the page. `look` is a
 * look asked for on the address (the tutor's ?night=), which wins. The root says suppressHydrationWarning
 * for this one attribute, and the portal's useKeptMode reads the same choice, so React agrees with it.
 */
export function shellModeScript(look: "dark" | "light" | null = null): string {
  return `(()=>{try{var p=document.currentScript&&document.currentScript.parentElement;var m=${JSON.stringify(look)}||document.documentElement.getAttribute("data-kp-mode");if(p&&(m==="dark"||m==="light"))p.setAttribute("data-mode",m)}catch(e){}})();`;
}

/**
 * The student portal's light or dark, from the student's account, run as the HTML is parsed (the
 * student layout, StudentModeScript.tsx). The student portal takes its choice from the account
 * (startsDark, lib/portal/prefs.ts), but the head script below can only read this browser's copy, which a
 * new device, a cleared browser or a choice made on another device leaves missing or out of date. This
 * puts the account's choice on the page before the loading frame (dashboard/student/loading.tsx) or the
 * portal paints, so the two never disagree. It writes nothing to this browser: the copy is the portal's
 * to keep, when the student's own portal shows or switches (useMode), so an admin viewing as a student,
 * or a parent on the same computer, keeps their own. ?night=0 (the design page's pictures) asks for
 * light, as startsDark does.
 */
export function savedModeScript(dark: boolean): string {
  const m = dark ? "dark" : "light";
  return `(()=>{try{var r=document.documentElement,m=${JSON.stringify(m)};if(new URLSearchParams(location.search).get("night")==="0")m="light";var d=m==="dark";r.setAttribute("data-kp-mode",m);if(r.classList.contains("dark")!==d){r.dataset.theme=d?"observatory":"ivory";r.classList.toggle("dark",d)}window.__kpStill&&window.__kpStill(m)}catch(e){}})();`;
}

/** The screens on today's place whose words come with the page. The tutor's are not: theirs still wait for the page's
 *  code, and the picture, fetched before it, held them back half a second (add them once the server draws them). */
const PLACE_PATHS = "^/(dashboard|learn|school|admin)(/|$)";
/** Today's still picture is asked for with the page. Named only in the stylesheet, a phone found it last, after every
 *  script, and drew it in strips over five seconds (phone speed, 2027-01-02). The student's own light is the account's,
 *  which savedModeScript says a moment later where this browser keeps none. The sizes are places.css's. */
const STILL_EARLY = `if(p&&new RegExp(${JSON.stringify(PLACE_PATHS)}).test(location.pathname)){window.__kpStill=function(m){window.__kpStill=null;var l=document.createElement("link");l.rel="preload";l.as="image";l.fetchPriority="high";l.href=p+(m==="dark"?"night":"day")+(matchMedia("(max-width: 700px) and (orientation: portrait)").matches?"-phone":"")+".webp";document.head.append(l)};if(k||!/^\\/dashboard\\/student/.test(location.pathname))window.__kpStill(m)}`;

/**
 * Runs while the HTML is parsed, before the first paint, on every page (app/layout.tsx), after the
 * palette scripts: on a signed-in screen it sets `data-kp-mode` (the portal's and the quiz's light or
 * dark) from the portal's kept choice; on every page it marks Reduce motion (`data-kp-still`), so a page
 * holds still from its first frame; on any page with a kept choice it gives the palette
 * (`data-theme`, `.dark`) the same darkness, so the quiz colors (quiz-roles.ts) match. On a signed-in
 * screen it also says which place today is (lib/places/today.ts).
 */
export function portalModeBootScript(): string {
  return `(()=>{try{var app=new RegExp(${JSON.stringify(APP_PATHS)}).test(location.pathname),k=null,s=null,p="";try{k=localStorage.getItem(app?${JSON.stringify(MODE_KEY)}:${JSON.stringify(SITE_KEY)});s=localStorage.getItem(${JSON.stringify(STILL_KEY)})}catch(e){}var r=document.documentElement;if(s==="still"||s==="off")r.setAttribute("data-kp-still","");if(app)try{var t=new Date(),v=${PLACE_OF};r.setAttribute(${JSON.stringify(PLACE_ATTR)},v);var n=${JSON.stringify(PLACE_NAMES)}[v];p="/places/"+n+"/still-";${JSON.stringify(STILLS)}.forEach(function(k){r.style.setProperty("--still-"+k,"url("+p+k+".webp)")})}catch(e){}var m=k==="dark"||k==="light"?k:app?"dark":null;if(!m)return;if(app)r.setAttribute("data-kp-mode",m);var d=m==="dark";if(r.classList.contains("dark")!==d){r.dataset.theme=d?"observatory":"ivory";r.classList.toggle("dark",d)}${STILL_EARLY}}catch(e){}})();`;
}
