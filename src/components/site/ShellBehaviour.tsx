"use client";

// What the frame does once the page is on screen (ported from the mock's site.js): the light and dark switch,
// the opening's scroll cue, the phone menu, the painting's still button, the press feedback on links and
// buttons, the one reveal, and the alive layer. It renders nothing.
import { useEffect } from "react";
import { PAUSE, PLAY } from "@/lib/marketing/site-words";
import { startWay } from "@/lib/gallery/way";
import { settleColors } from "@/lib/themes/sky-turn";
import { startAlive } from "./live/alive";
import { holdLoops } from "./live/hold-loops";
import { holdPictures, warmPictures } from "./live/by-mode";
import { line, orb } from "./live/kit";
import { watchPresses } from "./live/press";
import { keepInSight } from "./live/in-sight";
import { tuckWhileScrolling } from "./live/tuck";
import {
  deviceStill,
  MOTION_EVENT,
  prefersStill,
  setStillChosen,
  stillChosen,
} from "@/lib/painting/motion";

export default function ShellBehaviour() {
  useEffect(() => {
    const ks = document.getElementById("ks");
    if (!ks) return;
    const offs: (() => void)[] = [];
    const ac = new AbortController();
    const signal = ac.signal;
    offs.push(() => ac.abort());
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) =>
      addEventListener(type, fn, { passive: true, signal });

    /* ---------- page change: only the walk into the sign-in pages is animated (site.css, auth/cabin.css), and
       the way into the museum and back is held on the screen until the next page is painted (way.css) ---------- */
    addEventListener(
      "pageswap",
      (e) => {
        const swap = e as Event & {
          viewTransition?: { skipTransition(): void } | null;
          activation?: { entry?: { url?: string | null } } | null;
        };
        const to = swap.activation?.entry?.url ?? "";
        const held = ks.dataset.way === "fall" || ks.dataset.way === "rise";
        if (!held && (!to || !new URL(to).pathname.startsWith("/auth/")))
          swap.viewTransition?.skipTransition();
      },
      { signal }
    );

    /* ---------- a link to the research drops the visitor through its ceiling, and they rise back here ---------- */
    startWay(ks, signal);

    /* ---------- light and dark: the device's setting until the visitor picks one, then remembered ---------- */
    // the page and the knob change together, at the press (founder, 2026-12-28: the speed of a normal button): one
    // new set of colors in one frame, and only the valley behind takes a moment to turn (lib/themes/sky-turn.ts).
    // Easing every color on the page instead restyled all of it on every frame, and froze it for a second.
    const themes = [...ks.querySelectorAll<HTMLButtonElement>(".theme")];
    // a choice made on this page counts even where the browser will not keep it (storage blocked)
    let picked = false;
    const paintTheme = () =>
      themes.forEach((b) => b.setAttribute("aria-checked", String(ks.dataset.mode === "dark")));
    const setMode = (mode: string) => {
      ks.dataset.mode = mode;
      holdPictures(ks);
      paintTheme();
    };
    const flip = () => {
      const next = ks.dataset.mode === "dark" ? "light" : "dark";
      picked = true;
      setMode(next);
      settleColors();
      try {
        localStorage.setItem("karman-site-theme", next);
      } catch {
        /* the choice lasts for this page only */
      }
    };
    themes.forEach((b) => {
      b.addEventListener("click", flip, { signal });
      for (const near of ["pointerenter", "pointerdown", "focus"])
        b.addEventListener(near, () => warmPictures(ks), { signal });
    });
    // a page reached without a full load (the sign-up questions, straight after making the account) never ran the script
    // that sets this before the page is painted (SitePage.tsx, THEME_BOOT), so it stood dark on a light device
    if (ks.dataset.top === undefined) {
      let kept: string | null = null;
      try {
        kept = localStorage.getItem("karman-site-theme");
      } catch {
        /* no storage: the device decides */
      }
      const light = matchMedia("(prefers-color-scheme: light)").matches;
      const mode = kept === "dark" || kept === "light" ? kept : light ? "light" : "dark";
      if (mode !== ks.dataset.mode) setMode(mode);
    }
    paintTheme();
    tuckWhileScrolling(ks, signal);
    keepInSight(ks, signal);
    // until the visitor picks one, the theme follows the device, live
    const device = matchMedia("(prefers-color-scheme: light)");
    device.addEventListener(
      "change",
      (e) => {
        if (picked) return;
        let chosen: string | null = null;
        try {
          chosen = localStorage.getItem("karman-site-theme");
        } catch {
          /* no storage: keep following the device */
        }
        if (chosen === "dark" || chosen === "light") return;
        setMode(e.matches ? "light" : "dark");
      },
      { signal }
    );
    // the choice made in another tab, at once
    on("storage", (e) => {
      const { key, newValue } = e as StorageEvent;
      if (key !== "karman-site-theme" || (newValue !== "dark" && newValue !== "light")) return;
      if (newValue !== ks.dataset.mode) setMode(newValue);
      paintTheme();
    });
    // Back can bring this page as it was left (the browser's page cache), with the choice it had then: read the kept
    // one again, since the page after it may have changed it
    on("pageshow", (e) => {
      if (!(e as PageTransitionEvent).persisted) return;
      try {
        const kept = localStorage.getItem("karman-site-theme");
        if ((kept !== "dark" && kept !== "light") || kept === ks.dataset.mode) return;
        setMode(kept);
      } catch {
        /* no storage: the page stays as it was left */
      }
    });

    /* ---------- the footer's still button (home only): holds the painting and the films still, remembered ---------- */
    const motion = ks.querySelector<HTMLButtonElement>(".motion");
    if (motion) {
      const label = () => {
        motion.textContent = stillChosen() ? PLAY : PAUSE;
        // the device already asks for less motion: there is nothing to switch
        motion.hidden = deviceStill();
      };
      on(MOTION_EVENT as keyof WindowEventMap, label);
      label();
      motion.addEventListener(
        "click",
        () => {
          setStillChosen(!stillChosen());
        },
        { signal }
      );
    }

    /* ---------- the header scrolls away with the page; once the reader is down, the opening's cue goes ---------- */
    // data-top: where the browser cannot tie the top bar's color to the scroll itself (Firefox), the color waits for
    // this mark to go (painted.css). It used to lie over every page's heading from the start there
    const runScrolled = () => {
      ks.classList.toggle("scrolled", scrollY > 40);
      ks.toggleAttribute("data-top", scrollY <= 8);
    };
    on("scroll", runScrolled);
    // with the next picture: asked for here, where the page's start has just changed its colors, the place of the
    // scroll makes the browser work the whole page out on the spot (50 ms on a slow phone)
    const first = requestAnimationFrame(runScrolled);
    offs.push(() => cancelAnimationFrame(first));

    /* ---------- nothing animates off screen ----------
       Looping drawings cost the same whether or not anyone can see them, and on a phone that cost is felt
       as a sluggish scroll. Each section, and each card of drawings, is marked data-away while it is well
       off screen; kit.css pauses every animation inside it. */
    const away = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) =>
          (e.target as HTMLElement).toggleAttribute("data-away", !e.isIntersecting)
        ),
      { rootMargin: "240px 0px" }
    );
    ks.querySelectorAll("main > section, .ways li, .gua-cards li, .ft").forEach((el) =>
      away.observe(el)
    );
    offs.push(() => away.disconnect());
    holdLoops(ks, signal);

    /* ---------- the foot of the page: the top bar steps aside (foot.css), so it never covers the footer's
       links, and there is one Karman on the screen ---------- */
    const room = ks.querySelector(".ft-lake");
    if (room) {
      let near = false;
      // a page so short that its footer shows from the start keeps its bar: there is no scrolling up to get it back
      const stepAside = () => ks.toggleAttribute("data-foot", near && window.scrollY > 8);
      const foot = new IntersectionObserver(
        ([e]) => {
          near = e.isIntersecting;
          stepAside();
        },
        { threshold: 0.75 }
      );
      foot.observe(room);
      document.addEventListener("scroll", stepAside, { passive: true, signal });
      offs.push(() => foot.disconnect());
    }

    /* ---------- the top bar in use (data-bar): the keyboard is in it, or one of its menus is open. Then it stays at the
       foot of the page (foot.css, edge.css). Said on the page, because CSS asking with :has() restyled all of it ---------- */
    const bar = ks.querySelector<HTMLElement>(".hd");
    if (bar) {
      const used = () =>
        ks.toggleAttribute(
          "data-bar",
          bar.contains(document.activeElement) || !!bar.querySelector('[aria-expanded="true"]')
        );
      bar.addEventListener("focusin", used, { signal });
      bar.addEventListener("focusout", () => queueMicrotask(used), { signal });
      const opened = new MutationObserver(used);
      opened.observe(bar, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] });
      offs.push(() => opened.disconnect());
    }

    /* ---------- phone menu ---------- */
    const sheet = ks.querySelector<HTMLElement>("#menu");
    const mbtn = ks.querySelector<HTMLButtonElement>(".hd .menu");
    if (sheet && mbtn) {
      // It opens and closes the way menus do everywhere: its own button toggles it, and a tap outside,
      // a picked link, Escape, or tabbing out of it closes it. There is no separate close button.
      // It leaves a little quicker than it came (film.css, sheet-out), then is hidden.
      let leaving: ReturnType<typeof setTimeout> | undefined;
      offs.push(() => clearTimeout(leaving));
      const isOpen = () => !sheet.hidden && !sheet.hasAttribute("data-leaving");
      const set = (show: boolean, refocus = false) => {
        clearTimeout(leaving);
        sheet.removeAttribute("data-leaving");
        if (show || prefersStill()) sheet.hidden = !show;
        else if (!sheet.hidden) {
          sheet.setAttribute("data-leaving", "");
          leaving = setTimeout(() => {
            sheet.hidden = true;
            sheet.removeAttribute("data-leaving");
          }, 160);
        }
        mbtn.setAttribute("aria-expanded", String(show));
        if (show) sheet.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
        else if (refocus) mbtn.focus({ preventScroll: true });
      };
      const inside = (t: EventTarget | null) =>
        t instanceof Node && (sheet.contains(t) || mbtn.contains(t));
      mbtn.addEventListener("click", () => set(!isOpen()), { signal });
      on("pointerdown", (e) => isOpen() && !inside(e.target) && set(false));
      sheet.addEventListener("click", (e) => (e.target as Element).closest("a") && set(false), {
        signal,
      });
      sheet.addEventListener(
        "focusout",
        (e) => e.relatedTarget && !inside(e.relatedTarget) && set(false),
        { signal }
      );
      on("keydown", (e) => e.key === "Escape" && isOpen() && set(false, true));
    }

    /* ---------- working buttons: any of the site's buttons marked busy (data-busy or aria-busy, set by its
       form while it saves or sends) cannot be pressed again (alive.css), and after 400 ms the orb appears
       in it, so a wait is seen to be working. Shorter waits show nothing, which reads as instant ---------- */
    const orbs = new Map<HTMLElement, { t: ReturnType<typeof setTimeout>; stop?: () => void }>();
    const isBusy = (b: HTMLElement) => b.dataset.busy !== undefined || b.ariaBusy === "true";
    const syncBusy = () => {
      for (const b of ks.querySelectorAll<HTMLElement>(
        ".btn:is([data-busy], [aria-busy='true'])"
      )) {
        if (orbs.has(b) || b.querySelector(".go canvas")) continue;
        const entry: { t: ReturnType<typeof setTimeout>; stop?: () => void } = {
          t: setTimeout(() => {
            const c = document.createElement("span");
            c.className = "btn-orb";
            b.append(c);
            entry.stop = orb(c);
          }, 400),
        };
        orbs.set(b, entry);
      }
      for (const [b, entry] of orbs)
        if (!b.isConnected || !isBusy(b)) {
          clearTimeout(entry.t);
          entry.stop?.();
          b.querySelector(".btn-orb")?.remove();
          orbs.delete(b);
        }
    };
    const busyWatch = new MutationObserver(syncBusy);
    busyWatch.observe(ks, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-busy", "aria-busy"],
    });
    offs.push(() => busyWatch.disconnect());

    /* ---------- presses: a button's orb only if the next page takes over 400 ms; any other link to a page
       starts the line, which itself stays hidden for the first 400 ms ---------- */
    const press = watchPresses(ks, signal);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      const url = new URL(a.href, location.href);
      if (
        url.origin !== location.origin ||
        url.protocol === "mailto:" ||
        (url.pathname === location.pathname && url.hash)
      )
        return;
      if (a.classList.contains("btn")) press(a);
      else line.start(700);
    };
    document.addEventListener("click", onClick, { signal });
    on("pageshow", () => line.done());

    /* ---------- one reveal everywhere: rise a little and fade in, once ---------- */
    const rio = new IntersectionObserver(
      (es) =>
        es.forEach((x) => {
          // a block many screens tall never shows an eighth of itself at once: a third of the screen will do
          const seen =
            x.intersectionRatio >= 0.12 ||
            x.intersectionRect.height > (x.rootBounds?.height ?? window.innerHeight) / 3;
          if (x.isIntersecting && seen) {
            x.target.classList.add("on");
            rio.unobserve(x.target);
          }
        }),
      { threshold: [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12] }
    );
    ks.querySelectorAll(".rv").forEach((el) => rio.observe(el));
    offs.push(() => rio.disconnect());
    requestAnimationFrame(() => ks.classList.add("ready"));

    // the small touches stop where the choice is made, and start afresh when motion is back
    let alive = startAlive(ks);
    on(MOTION_EVENT as keyof WindowEventMap, () => {
      alive();
      alive = startAlive(ks);
    });
    offs.push(() => alive());
    // everything listens now: a tap made before this code came is answered (lib/perf/early-taps.ts)
    window.__kpAwake = true;
    window.__kpTaps?.live();
    return () => offs.forEach((off) => off());
  }, []);
  return null;
}
