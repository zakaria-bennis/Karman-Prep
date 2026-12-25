/*
 * The way into the museum and out of it (founder, 2026-12-25: "falling and land into this museum ... when they leave, they
 * go and rise back up to where they were before"). A press on any link to the research drops the visitor: the page rushes up
 * past them, clouds stream by, and they fall between the beams of the museum's roof and land. Leaving springs them up through
 * the roof and the clouds, and the page they came from settles where they left it.
 *
 * Two pages play one move, so each leaves the next a note. `data-way` on #ks says where the visitor is (styles/way.css):
 *   fall   the old page goes up            in    the museum, still among the clouds      land   through the roof, down
 *   here   just landed: the words come     rise  up and out of the museum
 *   back   the old page, still in clouds   home  it settles
 * Nobody falls who asked for less motion or reads the studies as a plain page: for them it is an ordinary change of page.
 */
import { walks } from "./boot";

const NOTE = "karman-way";
/** Where the visitor stood when they let go. */
const LEFT = "karman-way-from";
const MUSEUM = "/research";
const FALL_MS = 640;
const HOME_MS = 1000;
/** A note older than this belongs to another visit; and no page stays in the clouds longer. */
const STALE_MS = 9000;

interface Note {
  to: "down" | "up";
  at: number;
  path?: string;
}

/** Runs at the top of every marketing page, before anything is painted: a visitor on their way is still in the clouds. */
export const WAY_BOOT = `try{var n=JSON.parse(sessionStorage.getItem("${NOTE}")||"null");sessionStorage.removeItem("${NOTE}");if(n&&Date.now()-n.at<${STALE_MS}&&(n.to==="down"?location.pathname==="${MUSEUM}":n.path===location.pathname)){var k=document.getElementById("ks"),w=n.to==="down"?"in":"back";k.dataset.way=w;k.style.setProperty("--since",n.at-Date.now()+"ms");setTimeout(function(){if(k.dataset.way===w)delete k.dataset.way},${STALE_MS})}}catch(e){}`;

const put = (key: string, value: object) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: the next page simply opens */
  }
};
const read = <T>(key: string): T | null => {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
};

/** Out of the museum: called once the visitor is up among the clouds. */
export function goBackUp(cameFromHere: boolean) {
  const from = cameFromHere ? read<{ path: string }>(LEFT) : null;
  put(NOTE, { to: "up", at: Date.now(), path: from?.path ?? "/" } satisfies Note);
  if (cameFromHere) history.back();
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the site's pages change as whole documents
  else location.assign("/");
}

/** What the hall is made of, fetched while the visitor still looks at the link. */
function fetchHall(night: boolean) {
  const small = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 700;
  const hour = night ? "dusk" : "day";
  const sheets = ["wall", "ceiling", "floor"].map((n) => `${n}-${hour}${small ? "-s" : ""}.webp`);
  const files = [...["wall", "ceiling", "floor", "far"].map((n) => `${n}.bin`), ...sheets];
  for (const href of [MUSEUM, ...[...files, `far-${hour}.webp`].map((f) => `/gallery/${f}`)]) {
    const l = document.createElement("link");
    l.rel = "prefetch";
    l.href = href;
    document.head.append(l);
  }
  for (const n of ["bank", "lone"]) new Image().src = `/gallery/sky-${n}-${hour}.webp`;
}

/** On every page but the museum: the links that lead down, and the return. */
export function startWay(ks: HTMLElement, signal: AbortSignal) {
  if (location.pathname === MUSEUM) return;
  const link = (e: Event) =>
    (e.target as Element | null)?.closest?.<HTMLAnchorElement>(`a[href^="${MUSEUM}"]`);
  let fetched = false;
  const near = (e: Event) => {
    if (fetched || !link(e) || !walks()) return;
    fetched = true;
    fetchHall(ks.dataset.mode === "dark");
  };
  for (const type of ["pointerover", "touchstart", "focusin"])
    document.addEventListener(type, near, { passive: true, signal });

  document.addEventListener(
    "click",
    (e) => {
      const a = link(e);
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      if (a.target || !walks()) return;
      e.preventDefault();
      if (ks.dataset.way) return;
      near(e);
      const at = Date.now();
      put(LEFT, { path: location.pathname, y: scrollY });
      ks.style.setProperty("--since", "0ms");
      ks.dataset.way = "fall";
      setTimeout(() => {
        put(NOTE, { to: "down", at } satisfies Note);
        location.assign(a.href);
      }, FALL_MS);
      /* the museum could not be reached: the page comes back by itself */
      setTimeout(() => settle(ks), STALE_MS);
    },
    { signal }
  );

  /* the browser kept the page as it was left, high up */
  addEventListener("pageshow", (e) => e.persisted && settle(ks), { signal });
  if (ks.dataset.way !== "back") return;
  const from = read<{ path: string; y: number }>(LEFT);
  const ready = () => {
    if (from?.path === location.pathname && Math.abs(scrollY - from.y) > 2)
      scrollTo({ top: from.y, behavior: "instant" });
    requestAnimationFrame(() => requestAnimationFrame(() => settle(ks)));
  };
  /* its landscape first, if that is quick, so nothing changes under the visitor as they arrive */
  const since = performance.now();
  const wait = () => {
    if (signal.aborted) return;
    if (ks.dataset.valley === "ready" || performance.now() - since > 1400) ready();
    else setTimeout(wait, 50);
  };
  wait();
}

function settle(ks: HTMLElement) {
  if (ks.dataset.way !== "fall" && ks.dataset.way !== "back") return;
  ks.dataset.way = "home";
  setTimeout(() => {
    if (ks.dataset.way === "home") delete ks.dataset.way;
  }, HOME_MS + 40);
}

/** Drawn-out waiting is not a race: the clouds slow down. */
export function calmClouds(ks: HTMLElement) {
  ks.querySelectorAll(".way i").forEach((el) =>
    el.getAnimations().forEach((a) => a.updatePlaybackRate(0.3))
  );
}
