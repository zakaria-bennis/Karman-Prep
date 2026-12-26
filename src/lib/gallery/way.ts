/*
 * The way into the museum and out of it (founder, 2026-12-25: "falling and land into this museum ... they go and rise back
 * up to where they were before"; "very seamless"; "falling down through the clouds and then crashing into the ceiling").
 *
 * The page the visitor is on hangs high above the museum. While a link to the research is in view, everything on the way
 * down is made ready (ride.ts). A press drops the visitor through the page, the clouds and the museum's roof (plan.ts), all
 * in the page they are on. Only once they stand still does the address change, and the research page opens on a picture of
 * exactly what they see (`data-way="in"`), so nothing shows of it; there the pieces float back up and the ceiling closes.
 *
 * Leaving is the same the other way round: the page they came from was kept as it stood, words, place and landscape. They
 * jump up through the roof and the clouds and come out through it, and then the real one takes its place
 * (`data-way="back"`).
 *
 * Nobody falls who asked for less motion or reads the studies as a plain page: for them it is an ordinary change of page.
 */
import { walks } from "./boot";
import { hole, type Point } from "./hole";
import { WORKS } from "./plan";
import type { Ride } from "./ride";

const MUSEUM = "/research";
/** What one page leaves the next: that the visitor is on their way, and where they stood. */
const NOTE = "karman-way";
const LEFT = "karman-way-from";
/** Pictures of the hall they landed in and of the landscape they left, and the page above, as it stood. */
const HALL = "karman-way-hall";
const VALLEY = "karman-way-valley";
const PAGE = "karman-way-page";
/** The links down that scroll with the page. */
const LINKS = `:is(main, footer) a[href^="${MUSEUM}"]`;
/** A note older than this belongs to another visit. */
const STALE_MS = 9000;
/** A press waits this long for the hall below; then the page simply changes. */
const PATIENCE_MS = 2500;
/** The hall below is let go this long after the last link to it left the screen. */
const IDLE_MS = 6000;

/** The pictures behind a page's words (SiteValley.tsx answers "karman:keep"). */
export type Kept = (string | null)[];
interface From {
  path: string;
  y: number;
  /** Where on the screen they pressed. */
  at?: Point;
  /** The link they pressed, counted among LINKS, and how far down the screen it stood. The page may be shorter or longer
   *  when it opens again (its scripts finish some sections), so a number of pixels alone is not the same place. */
  nth?: number;
  top?: number;
}

/** The page above the hall, on the way out. */
export interface Above {
  box: HTMLElement;
  /** Painted, still out of sight, so that nothing has to wait for it on the way up. */
  ready: () => Promise<void>;
  /** How much of it is there: 1 all, 0 none. */
  show: (page: number) => void;
}

/** Runs at the top of every marketing page, before anything is painted: a page that carries a move on opens on the picture
 *  the last one ended with. The browser's own Back button finds the same landscape too. */
export const WAY_BOOT = `try{var S=sessionStorage,n=JSON.parse(S.getItem("${NOTE}")||"null");S.removeItem("${NOTE}");var f=JSON.parse(S.getItem("${LEFT}")||"null"),v=performance.getEntriesByType("navigation")[0],P=location.pathname,w=P==="${MUSEUM}"?n&&Date.now()-n.at<${STALE_MS}&&S.getItem("${HALL}")&&"in":f&&f.path===P&&(n&&Date.now()-n.at<${STALE_MS}||v&&v.type==="back_forward")&&"back";if(w){var k=document.getElementById("ks"),u=S.getItem(w==="in"?"${HALL}":"${VALLEY}");k.dataset.way=w;if(u)k.style.setProperty("--way-still","url("+u+")");setTimeout(function(){if(k.dataset.way===w)delete k.dataset.way},${STALE_MS})}}catch(e){}`;

/** Runs at the end of the page, still before it is painted: back above, it stands where it was left, with everything that
 *  had already come into view. The browser's own memory of the place is a plain number, and it would glide there. */
export const WAY_PLACE = `try{var k=document.getElementById("ks");if(k.dataset.way==="back"){history.scrollRestoration="manual";var f=JSON.parse(sessionStorage.getItem("${LEFT}")),a=document.querySelectorAll('${LINKS}')[f.nth];scrollTo({top:f.y,behavior:"instant"});if(a)scrollBy({top:a.getBoundingClientRect().top-f.top,behavior:"instant"});k.querySelectorAll(".rv,.kin").forEach(function(e){if(e.getBoundingClientRect().top<innerHeight)e.classList.add("on")})}}catch(e){}`;

const put = (key: string, value: string) => {
  try {
    sessionStorage.setItem(key, value);
    return true;
  } catch {
    /* storage blocked or full: the next page simply opens */
    return false;
  }
};
const take = (key: string): string | null => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};
const forget = (...keys: string[]) => {
  try {
    keys.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* it was never written */
  }
};
const from = (): From | null => {
  try {
    return JSON.parse(take(LEFT) ?? "null") as From | null;
  } catch {
    return null;
  }
};

/** The page as it stands, without its scripts: what lies above the museum. */
function keepPage(at: Point, link: Element) {
  const kept: Kept = [];
  document.dispatchEvent(new CustomEvent("karman:keep", { detail: kept }));
  const valley = kept.find(Boolean);
  if (valley) put(VALLEY, valley);
  else forget(VALLEY);
  const copy = document.documentElement.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll("script, noscript, iframe, video, canvas, .way, .kc, link[rel=preload]")
    .forEach((el) => el.remove());
  if (!put(PAGE, `<!doctype html>${copy.outerHTML}`)) forget(PAGE);
  const nth = [...document.querySelectorAll(LINKS)].indexOf(link);
  const { top } = link.getBoundingClientRect();
  put(LEFT, JSON.stringify({ path: location.pathname, y: scrollY, at, nth, top } satisfies From));
}

/** In the museum: puts the page the visitor came from above the hall, out of sight, and returns it. One who came from
 *  elsewhere finds the home page's valley there. */
export function pageAbove(ks: HTMLElement, came: boolean): Above {
  const box = document.createElement("div");
  box.className = "way way-above";
  box.setAttribute("aria-hidden", "true");
  const whole = box.appendChild(document.createElement("div"));
  const was = came ? from() : null;
  const html = was ? take(PAGE) : null;
  if (was && html) {
    const frame = document.createElement("iframe");
    /* a picture to look at: nothing in it runs or can be reached */
    frame.setAttribute("sandbox", "allow-same-origin");
    frame.tabIndex = -1;
    frame.inert = true;
    frame.addEventListener("load", () => {
      const d = frame.contentDocument;
      const root = d?.getElementById("ks");
      if (!d || !root) return;
      root.dataset.way = "back";
      const valley = take(VALLEY);
      if (valley) root.style.setProperty("--way-still", `url(${valley})`);
      const place = () => frame.contentWindow?.scrollTo({ top: was.y, behavior: "instant" });
      place();
      void d.fonts.ready.then(place);
    });
    frame.srcdoc = html;
    whole.append(frame);
  }
  ks.append(box);
  const show = (page: number) => {
    const { clientWidth: w, clientHeight: h } = box;
    const at = was?.at ?? { x: w / 2, y: h / 2 };
    const { scale, round } = hole(page, at, w, h);
    box.style.visibility = "visible";
    box.style.maskImage = page < 1 ? round : "none";
    whole.style.transformOrigin = `${at.x}px ${at.y}px`;
    whole.style.scale = scale.toFixed(4);
  };
  const ready = async () => {
    show(0);
    /* the graphics card takes it up at the size it ends with */
    whole.style.scale = "1";
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  };
  return { box, ready, show };
}

/** Out of the museum. `steps`: how far back the page they came from is, or 0 for a visitor who came from elsewhere.
 *  `up`: they have risen to it, not left an ordinary page. */
export function goBackUp(steps: number, up: boolean) {
  if (up) put(NOTE, JSON.stringify({ at: Date.now() }));
  if (steps) history.go(-steps);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the site's pages change as whole documents
  else location.assign("/");
}

/** Asks the browser, where it can, to fetch the research page itself ahead of the press. */
function foretell() {
  const id = "karman-way-next";
  if (document.getElementById(id) || !HTMLScriptElement.supports?.("speculationrules")) return;
  const s = document.createElement("script");
  s.id = id;
  s.type = "speculationrules";
  s.textContent = JSON.stringify({ prefetch: [{ urls: [MUSEUM], eagerness: "immediate" }] });
  document.head.append(s);
}

/** On every page but the museum: the links that lead down, and the return. */
export function startWay(ks: HTMLElement, signal: AbortSignal) {
  if (location.pathname === MUSEUM) return forget(HALL);
  const was = from();
  if (ks.dataset.way === "back") arrive(ks, was, signal);
  /* it is about this one visit to the museum */
  forget(LEFT, PAGE, VALLEY, HALL);

  let ride: Promise<Ride | null> | null = null;
  /** The links to the research that are on the screen. */
  const seen = new Set<Element>();
  let idle = 0;
  const letGo = () => {
    clearTimeout(idle);
    void ride?.then((r) => r?.dispose());
    ride = null;
  };
  /** Makes the hall ready below the page. */
  const ready = () => {
    clearTimeout(idle);
    foretell();
    ride ??= import("./ride").then(({ Ride }) => Ride.ready(ks)).catch(() => null);
    return ride;
  };
  signal.addEventListener("abort", letGo);

  const link = (e: Event) =>
    (e.target as Element | null)?.closest?.<HTMLAnchorElement>(`a[href^="${MUSEUM}"]`);
  /* the page is kept while the finger is still down, so the fall begins at once */
  let kept = -1;
  let pressed: Point | null = null;
  document.addEventListener(
    "pointerdown",
    (e) => {
      const a = link(e);
      if (!a || !walks() || ks.dataset.way) return;
      pressed = { x: e.clientX, y: e.clientY };
      keepPage(pressed, a);
      kept = scrollY;
    },
    { passive: true, signal }
  );
  const near = (e: Event) => void (link(e) && walks() && ready());
  for (const type of ["pointerover", "touchstart", "focusin"])
    document.addEventListener(type, near, { passive: true, signal });
  if ("IntersectionObserver" in window) {
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) seen[e.isIntersecting ? "add" : "delete"](e.target);
      clearTimeout(idle);
      if (seen.size && walks()) idle = window.setTimeout(ready, 300);
      else if (!ks.dataset.way) idle = window.setTimeout(letGo, IDLE_MS);
    });
    ks.querySelectorAll(`a[href^="${MUSEUM}"]`).forEach((a) => watch.observe(a));
    signal.addEventListener("abort", () => watch.disconnect());
  }

  const fall = async (a: HTMLAnchorElement) => {
    ks.dataset.way = "wait";
    const late = new Promise<null>((done) => setTimeout(done, PATIENCE_MS, null));
    const down = await Promise.race([ready(), late]);
    if (signal.aborted) return;
    if (down) {
      const { left, top, width, height } = a.getBoundingClientRect();
      const at = (kept === scrollY && pressed) || { x: left + width / 2, y: top + height / 2 };
      if (kept !== scrollY) keepPage(at, a);
      ks.dataset.way = "fall";
      const stop = WORKS.indexOf(a.hash.slice(1) as (typeof WORKS)[number]) + 1;
      const hall = await down.fall(stop, at);
      if (put(HALL, hall)) put(NOTE, JSON.stringify({ at: Date.now() }));
    }
    location.assign(a.href);
    /* the museum could not be reached: the page comes back by itself */
    setTimeout(reset, STALE_MS);
  };
  /** The page as it was before the press. */
  const reset = () => {
    if (ks.dataset.way !== "fall" && ks.dataset.way !== "wait") return;
    letGo();
    delete ks.dataset.way;
  };
  /* before the browser keeps this page for the way back: it comes back as the visitor left it */
  addEventListener("pagehide", reset, { signal });
  addEventListener(
    "pageshow",
    (e) => {
      if (!e.persisted) return;
      forget(NOTE, LEFT, PAGE, VALLEY, HALL);
      if (seen.size && walks()) void ready();
    },
    { signal }
  );

  document.addEventListener(
    "click",
    (e) => {
      const a = link(e);
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      if (a.target || !walks()) return;
      e.preventDefault();
      if (ks.dataset.way !== "wait" && ks.dataset.way !== "fall") void fall(a);
    },
    { signal }
  );
}

/** Back above, on a page that loaded anew: at the same place, and the picture gives way to the live landscape. */
function arrive(ks: HTMLElement, was: From | null, signal: AbortSignal) {
  const same = was && document.querySelectorAll(LINKS)[was.nth ?? -1];
  const place = () => {
    if (!was) return;
    const off = same ? same.getBoundingClientRect().top - (was.top ?? 0) : was.y - scrollY;
    if (Math.abs(off) > 1) scrollTo({ top: scrollY + off, behavior: "instant" });
  };
  place();
  /* and it stays there while the page takes its full height, until the visitor moves it */
  const settling = new ResizeObserver(place);
  settling.observe(document.body);
  const free = () => settling.disconnect();
  signal.addEventListener("abort", free);
  /* the browser remembers places by itself again */
  const own = () => void (history.scrollRestoration = "auto");
  addEventListener("pagehide", own, { signal });
  for (const type of ["wheel", "touchmove", "keydown", "pointerdown"])
    addEventListener(type, free, { passive: true, once: true, signal });
  const since = performance.now();
  const wait = () => {
    if (signal.aborted) return;
    if (ks.dataset.valley !== "ready" && performance.now() - since < 6000)
      return void setTimeout(wait, 100);
    /* its landscape fades in over the picture */
    setTimeout(() => {
      free();
      own();
      delete ks.dataset.way;
      ks.style.removeProperty("--way-still");
    }, 1200);
  };
  wait();
}
