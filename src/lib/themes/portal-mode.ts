// Light or dark: one choice for every signed-in screen (founder, 2026-12-05: "if your portal is set to
// dark mode, then your portal is set to dark mode"). The choice is the student's own, kept with their
// account (Settings, Display); each portal copies it to this browser's `karman-site-theme` every time
// it shows (useMode in useShellEffects.ts), so the screens outside the portal (the exam list, an exam,
// a quiz, onboarding) read the same choice before they paint, instead of the device's or the website's
// own. With nothing kept, the signed-in screens are dark (founder, 2026-11-18); the public website
// keeps following the device until a choice is made.

/** This browser's copy of the light or dark choice ("dark" or "light"). */
export const MODE_KEY = "karman-site-theme";

/** The signed-in screens, as a regular expression source for the boot scripts and as a test. */
export const APP_PATHS =
  "^/(dashboard|learn|tutor|school|admin|onboarding|portal|appearance|join|checkout)(/|$)";

export const isAppPath = (path: string) => new RegExp(APP_PATHS).test(path);

/** The kept choice; on a signed-in screen with none kept, dark. Null on the website with none kept. */
export function keptMode(path: string): "dark" | "light" | null {
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(MODE_KEY);
  } catch {
    /* storage blocked: as if nothing were kept */
  }
  if (kept === "dark" || kept === "light") return kept;
  return isAppPath(path) ? "dark" : null;
}

/** Keeps a portal's choice in this browser for the screens outside the portal. */
export function keepMode(dark: boolean) {
  try {
    localStorage.setItem(MODE_KEY, dark ? "dark" : "light");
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
 * Runs while the HTML is parsed, before the first paint, on every page (app/layout.tsx), after the
 * palette scripts: on a signed-in screen it sets `data-kp-mode` (the portal's and the quiz's light or
 * dark), and on any page with a kept choice it gives the palette (`data-theme`, `.dark`) the same
 * darkness, so the quiz colors (quiz-roles.ts) match.
 */
export function portalModeBootScript(): string {
  return `(()=>{try{var k=null;try{k=localStorage.getItem(${JSON.stringify(MODE_KEY)})}catch(e){}var app=new RegExp(${JSON.stringify(APP_PATHS)}).test(location.pathname);var m=k==="dark"||k==="light"?k:app?"dark":null;if(!m)return;var r=document.documentElement;if(app)r.setAttribute("data-kp-mode",m);var d=m==="dark";if(r.classList.contains("dark")!==d){r.dataset.theme=d?"observatory":"ivory";r.classList.toggle("dark",d)}}catch(e){}})();`;
}
