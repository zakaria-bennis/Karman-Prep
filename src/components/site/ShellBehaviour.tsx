"use client";

// What the frame does once the page is on screen (ported from the mock's site.js): the light and dark switch,
// the opening's scroll cue, the phone menu, the painting's still button, the press feedback on links and
// buttons, the one reveal, and the alive layer. It renders nothing.
import { useEffect } from "react";
import { SKY_FADE, SKY_WAIT, skyStill } from "@/components/shared/skyTime";
import { SITE } from "@/lib/marketing/site-copy";
import { startWay } from "@/lib/gallery/way";
import { startAlive } from "./live/alive";
import { line, orb } from "./live/kit";
import { watchPresses } from "./live/press";
import { motionPaused, setMotionPaused } from "./live/motion";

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
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    // the knob sets off at the press; the page follows a moment later (shared/skyTime.ts)
    const themes = [...ks.querySelectorAll<HTMLButtonElement>(".theme")];
    let heading: "dark" | "light" | null = null;
    let turn = 0;
    let fade = 0;
    // a choice made on this page counts even where the browser will not keep it (storage blocked)
    let picked = false;
    const paintTheme = () => {
      const to = heading ?? (ks.dataset.mode === "dark" ? "dark" : "light");
      themes.forEach((b) => {
        b.setAttribute("aria-checked", String(to === "dark"));
        if (heading) b.dataset.to = heading;
        else delete b.dataset.to;
      });
    };
    /** The page takes the theme the knob is headed for. */
    const change = () => {
      if (!heading) return;
      clearTimeout(turn);
      const next = heading;
      heading = null;
      // one fade at a time: a second press while the page fades starts it again, and never cuts it short
      clearTimeout(fade);
      ks.classList.add("theming");
      ks.dataset.mode = next;
      paintTheme();
      fade = window.setTimeout(() => ks.classList.remove("theming"), SKY_FADE);
    };
    const flip = () => {
      const now = ks.dataset.mode === "dark" ? "dark" : "light";
      const next = (heading ?? now) === "dark" ? "light" : "dark";
      picked = true;
      try {
        localStorage.setItem("karman-site-theme", next);
      } catch {
        /* the choice lasts for this page only */
      }
      // pressed again before the page had changed: the last press wins, and the knob turns round
      clearTimeout(turn);
      heading = next === now ? null : next;
      paintTheme();
      if (!heading) return;
      // motion held still, by the device or by the footer's button: the page changes at the press
      if (skyStill() || motionPaused()) change();
      else turn = window.setTimeout(change, SKY_WAIT[next]);
    };
    offs.push(() => {
      clearTimeout(turn);
      clearTimeout(fade);
    });
    themes.forEach((b) => b.addEventListener("click", flip, { signal }));
    paintTheme();
    // leaving before the page has changed: it is in the chosen theme if the visitor comes back to it
    addEventListener("pagehide", change, { signal });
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
        ks.dataset.mode = e.matches ? "light" : "dark";
        paintTheme();
      },
      { signal }
    );

    /* ---------- the footer's still button (home only): holds the painting and the films still, remembered ---------- */
    const motion = ks.querySelector<HTMLButtonElement>(".motion");
    if (motion) {
      const label = () => {
        motion.textContent = motionPaused() ? SITE.play : SITE.pause;
      };
      motion.hidden = reduce;
      label();
      motion.addEventListener(
        "click",
        () => {
          setMotionPaused(!motionPaused());
          label();
        },
        { signal }
      );
    }

    /* ---------- the header scrolls away with the page; once the reader is down, the opening's cue goes ---------- */
    const runScrolled = () => ks.classList.toggle("scrolled", scrollY > 40);
    on("scroll", runScrolled);
    runScrolled();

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

    /* ---------- the foot of the page: the top bar steps aside (foot.css), so it never covers the footer's
       links, and there is one Karman on the screen ---------- */
    const room = ks.querySelector(".ft-lake");
    if (room) {
      const foot = new IntersectionObserver(
        ([e]) => ks.toggleAttribute("data-foot", e.isIntersecting),
        { threshold: 0.75 }
      );
      foot.observe(room);
      offs.push(() => foot.disconnect());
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
        if (show || reduce) sheet.hidden = !show;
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
          if (x.isIntersecting) {
            x.target.classList.add("on");
            rio.unobserve(x.target);
          }
        }),
      { threshold: 0.12 }
    );
    ks.querySelectorAll(".rv").forEach((el) => rio.observe(el));
    offs.push(() => rio.disconnect());
    requestAnimationFrame(() => ks.classList.add("ready"));

    offs.push(startAlive(ks));
    return () => offs.forEach((off) => off());
  }, []);
  return null;
}
