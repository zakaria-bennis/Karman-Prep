"use client";

// The museum on the Research page (lib/gallery) and the ways round it: the page's own scrolling, the list of studies
// along the bottom, the arrows beside it, the left and right keys, and a sideways drag. All of them only scroll the
// page, so nothing is ever taken over and nothing holds the visitor back. The hall is round: the page is many laps
// long, opens in the middle, and goes back there unseen while the visitor rests, so there is always more of it both
// ways. The words are in ResearchSections.tsx and fade in at their stop.
//
// The section is either walked (data-walk) or read as a plain page. It is walked when nothing asks for stillness;
// GALLERY_BOOT decides that before the first paint, and "Read it as a page" remembers the visitor's choice.
import { useCallback, useEffect, useRef, useState } from "react";
import { READ_KEY, walks } from "@/lib/gallery/boot";
import {
  HOME,
  LAPS,
  STOPS,
  WEEK,
  WORKS,
  lap,
  nearest,
  spoken,
  stacked,
  type Room,
} from "@/lib/gallery/plan";
import { ROUNDS } from "@/lib/gallery/collection";
import { INTRO_SEEN } from "@/components/site/home/intro/boot";
import { Walk } from "@/lib/gallery/walk";
import { goBackUp, pageAbove } from "@/lib/gallery/way";
import { motionPaused } from "../live/motion";

interface Words {
  rail: string;
  jump: string;
  before: string;
  after: string;
  week: string;
  read: string;
  walk: string;
}

/** The page's own bar and the way through, in pixels: a work and its words stand between them. */
const BAR = 92;
const RAIL = 84;

function Chevron({ back = false }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={back ? "M14.5 5.5 8 12l6.5 6.5" : "M9.5 5.5 16 12l-6.5 6.5"} />
    </svg>
  );
}

export default function Gallery({ words, names }: { words: Words; names: string[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const [walking, setWalking] = useState(false);
  /** Reading because the visitor asked, or motion is held: the hall can be offered again. */
  const [offer, setOffer] = useState(false);
  const [up, setUp] = useState(false);
  const [at, setAt] = useState(0);

  /** Reading only because the words would not fit beside the works on this screen. */
  const cramped = useRef(false);
  /** The width at which that was last found out. */
  const tried = useRef(0);
  const room = useRef<Room>([0.12, 0.44]);

  /** Up through the ceiling, while there is a hall to leave. */
  const rise = useRef<(() => Promise<void>) | null>(null);

  const root = useCallback(() => document.getElementById("top"), []);

  /** Scrolls the page to a stop of the walk, the short way round. */
  const go = useCallback(
    (k: number, smooth = true) => {
      const el = root();
      if (!el) return;
      const to = nearest(scrolled(el), lap(k));
      const top = el.offsetTop + to * step(el);
      /* a far jump dips the picture and is there (lib/gallery/walk.ts); a step glides */
      const near = Math.abs(top - scrollY) < 2.3 * step(el);
      scrollTo({ top, behavior: smooth && near ? "smooth" : "instant" });
    },
    [root]
  );

  /** Turns the section over between walking and reading, and keeps the visitor at the same study. */
  const turn = useCallback(
    (walk: boolean, study?: number) => {
      const el = root();
      if (!el || walk === "walk" in el.dataset) return;
      const line = innerHeight * 0.4;
      const stops = stopsOf(el);
      const here = walk
        ? (study ?? stops.findLastIndex((s) => s.getBoundingClientRect().top < line))
        : lap(Math.round(scrolled(el)));
      if (walk) {
        el.dataset.walk = "";
        scrollTo({
          top: el.offsetTop + (HOME + Math.max(0, here)) * step(el),
          behavior: "instant",
        });
      } else {
        delete el.dataset.walk;
        if (here > 0) stops[here].scrollIntoView({ behavior: "instant" });
        else scrollTo({ top: 0, behavior: "instant" });
      }
      setWalking(walk);
    },
    [root]
  );

  useEffect(() => {
    const el = root();
    if (!el) return;
    /* a visit that came from another page without a full load did not run the boot script */
    if (!("booted" in el.dataset) && walks()) el.dataset.walk = "";
    const on = "walk" in el.dataset;
    setWalking(on);
    setOffer(!on);
    /* the footer's button and the device's own setting: held still means reading */
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const still = () => {
      if (!reduce.matches && !motionPaused()) return;
      turn(false);
      setOffer(false);
    };
    still();
    document.addEventListener("karman:motion", still);
    reduce.addEventListener("change", still);
    return () => {
      document.removeEventListener("karman:motion", still);
      reduce.removeEventListener("change", still);
    };
  }, [root, turn]);

  /* the logo, "Leave" and, in the hall, Escape: back to the very place the visitor left */
  useEffect(() => {
    const came = cameFromHere();
    const arrived = history.length;
    /* links inside the page, read as a page, each add a step */
    const steps = () => (came ? 1 + history.length - arrived : 0);
    const leave = async () => {
      const up = rise.current;
      await up?.();
      try {
        /* rising is arrival enough: the home page's intro does not play after it */
        if (up) sessionStorage.setItem(INTRO_SEEN, "1");
      } catch {
        /* storage blocked: the intro plays */
      }
      goBackUp(steps(), !!up);
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.("a.mark, a.leave")) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      void leave();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !rise.current || e.defaultPrevented) return;
      if ((e.target as Element).matches?.("input, select, textarea")) return;
      /* an open menu closes first */
      if (document.querySelector('.hd [aria-expanded="true"]')) return;
      void leave();
    };
    document.addEventListener("click", onClick);
    addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("click", onClick);
      removeEventListener("keydown", onKey, true);
    };
  }, []);

  useEffect(() => {
    const el = root();
    const ks = document.getElementById("ks");
    if (!walking || !el || !stage.current || !ks) return;
    const c = stage.current.appendChild(document.createElement("canvas"));
    const letGo = () => {
      /* Safari keeps a canvas's memory until its size is nothing */
      c.width = c.height = 0;
      c.remove();
    };
    /* a fresh visit opens in the middle of the laps; one that comes back stands where it left */
    if (scrolled(el) < 1) scrollTo({ top: el.offsetTop + HOME * step(el), behavior: "instant" });
    const pins = stopsOf(el).map((s) => s.querySelector<HTMLElement>(".gl-pin") ?? s);
    /* the words keep their size and a work takes the room they leave: on a small screen, or with larger text, the
       work gets smaller, and when there is no fair room left the page is read instead */
    const fit = () => {
      const says = [...el.querySelectorAll<HTMLElement>("li .gl-say")];
      const needs = says.map(
        (s) =>
          s.lastElementChild!.getBoundingClientRect().bottom -
          s.firstElementChild!.getBoundingClientRect().top
      );
      says.forEach((s, i) => s.style.setProperty("--need", `${needs[i].toFixed(0)}px`));
      const need = Math.max(...needs);
      /* Safari can call a page it has just opened taller than what shows of it */
      const tall = Math.min(pins[0].offsetHeight, innerHeight);
      const wide = c.clientWidth / c.clientHeight;
      let fits = need <= tall - 2 * RAIL;
      if (stacked(wide)) {
        const low = Math.min(0.6 * tall, tall - RAIL - need);
        fits = low - BAR >= 120;
        el.style.setProperty("--split", `${low.toFixed(0)}px`);
        room.current = [BAR / c.clientHeight, (low - 14) / c.clientHeight];
      }
      if (fits) return true;
      cramped.current = true;
      tried.current = innerWidth;
      turn(false);
      setOffer(false);
      return false;
    };
    if (!fit()) return letGo();
    /* again when the font arrives, or a phone's browser changes the height of its screen */
    const sized = new ResizeObserver(() => c.isConnected && fit());
    [...pins, ...el.querySelectorAll("li .gl-say > *")].forEach((e) => sized.observe(e));
    addEventListener("resize", fit);
    const speak = (p: number) => {
      pins.forEach((pin, k) => {
        const on = spoken(k, p);
        pin.style.setProperty("--on", on.toFixed(3));
        pin.toggleAttribute("data-off", on < 0.5);
      });
      setAt(lap(Math.round(p)));
    };
    /* the visitor has just landed: a picture of the hall is up until this one is the same (lib/gallery/way.ts) */
    const landed = ks.dataset.way === "in";
    let above: HTMLElement | null = null;
    let later = 0;
    const walk = new Walk(c, {
      whole: landed,
      room: () => room.current,
      night: () => ks.dataset.mode === "dark",
      scrolled: () => scrolled(el),
      onReady: () => {
        setUp(true);
        ks.dataset.gallery = "ready";
        rise.current = async () => {
          /* pressed twice: the first press is on its way */
          if (ks.dataset.way === "rise") return new Promise(() => {});
          above ??= pageAbove(ks, cameFromHere());
          ks.dataset.way = "rise";
          await walk.rise();
        };
        later = window.setTimeout(() => {
          if (ks.dataset.way === "in") delete ks.dataset.way;
          ks.style.removeProperty("--way-still");
          /* the page above, ready before it is asked for */
          above ??= pageAbove(ks, cameFromHere());
        }, 1200);
      },
      onLid: (edge) => {
        if (above) above.style.translate = `0 ${((edge - 1) * above.clientHeight).toFixed(1)}px`;
      },
      onWalk: speak,
    });
    speak(scrolled(el));
    void walk.start().then((stands) => {
      /* no graphics card: the same words as a plain page, with photographs of the exhibits */
      if (!stands && c.isConnected) turn(false);
    });
    /* a link inside the page (the list, the week's studies) goes to the study's stop */
    const onLink = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
      const k = a ? stopOf(a.hash) : -1;
      if (k < 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      history.replaceState(null, "", a!.hash);
      go(k);
    };
    const now = () => Math.round(scrolled(el));
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if ((e.target as Element).matches?.("input, select, textarea, [contenteditable]")) return;
      if (e.key === "ArrowRight") go(now() + 1);
      else if (e.key === "ArrowLeft") go(now() - 1);
    };
    /* the keyboard can reach a link that waits out of sight: walk to it */
    const onFocus = (e: FocusEvent) => {
      const k = pins.findIndex((pin) => pin.contains(e.target as Element));
      if (k >= 0 && k !== lap(now())) go(k, false);
    };
    /* the hall runs sideways, so a sideways drag or two fingers on a trackpad walk along it too */
    let glide = 0;
    const slide = (dx: number) =>
      scrollBy({ top: (dx / innerWidth) * step(el) * 1.15, behavior: "instant" });
    const onWheel = (e: WheelEvent) => {
      cancelAnimationFrame(glide);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) slide(e.deltaX);
    };
    let from: { x: number; y: number; at: number; pace: number; way: "" | "x" | "y" } | null = null;
    const onDown = (e: TouchEvent) => {
      cancelAnimationFrame(glide);
      const t = e.touches[0];
      from =
        e.touches.length === 1
          ? { x: t.clientX, y: t.clientY, at: performance.now(), pace: 0, way: "" }
          : null;
    };
    const onDrag = (e: TouchEvent) => {
      if (!from) return;
      const t = e.touches[0];
      const [dx, dy] = [from.x - t.clientX, from.y - t.clientY];
      if (!from.way && Math.hypot(dx, dy) < 8) return;
      from.way ||= Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      if (from.way === "y") return;
      const time = performance.now();
      const pace = dx / Math.max(1, time - from.at);
      from = { ...from, x: t.clientX, at: time, pace: from.pace * 0.4 + pace * 0.6 };
      slide(dx);
    };
    const onUp = () => {
      rest();
      if (from?.way !== "x" || performance.now() - from.at > 90) return;
      let { pace } = from;
      let last = performance.now();
      const on = (time: number) => {
        const dt = Math.min(40, time - last);
        last = time;
        slide(pace * dt);
        pace *= Math.exp(-dt / 420);
        if (Math.abs(pace) > 0.02) glide = requestAnimationFrame(on);
      };
      glide = requestAnimationFrame(on);
    };
    /* many laps from the middle, and still: back to the same place in the middle lap */
    let idle = 0;
    const rest = () => {
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        /* whole rounds of the paintings, so the ones in view stay the same */
        const laps = Math.round((scrolled(el) - HOME) / STOPS / ROUNDS) * ROUNDS;
        if (Math.abs(laps) > LAPS / 4)
          scrollBy({ top: -laps * STOPS * step(el), behavior: "instant" });
      }, 900);
    };
    /* before the browser keeps this page: its own Forward button finds the visitor standing in the hall */
    const onHide = () => {
      if (ks.dataset.way !== "rise") return;
      delete ks.dataset.way;
      above?.remove();
      above = null;
      walk.settle();
    };
    document.addEventListener("click", onLink);
    addEventListener("pagehide", onHide);
    addEventListener("scroll", rest, { passive: true });
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    addEventListener("touchstart", onDown, { passive: true });
    addEventListener("touchmove", onDrag, { passive: true });
    addEventListener("touchend", onUp, { passive: true });
    addEventListener("touchcancel", onUp, { passive: true });
    /* a link from elsewhere to one study */
    const onHash = () => {
      const k = stopOf(location.hash);
      if (k >= 0) go(k, false);
    };
    onHash();
    addEventListener("hashchange", onHash);
    return () => {
      walk.dispose();
      setUp(false);
      delete ks.dataset.gallery;
      rise.current = null;
      cancelAnimationFrame(glide);
      clearTimeout(idle);
      sized.disconnect();
      removeEventListener("resize", fit);
      document.removeEventListener("click", onLink);
      removeEventListener("pagehide", onHide);
      clearTimeout(later);
      above?.remove();
      removeEventListener("hashchange", onHash);
      removeEventListener("scroll", rest);
      removeEventListener("wheel", onWheel);
      removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
      removeEventListener("touchstart", onDown);
      removeEventListener("touchmove", onDrag);
      removeEventListener("touchend", onUp);
      removeEventListener("touchcancel", onUp);
      pins.forEach((p) => {
        p.style.removeProperty("--on");
        p.removeAttribute("data-off");
      });
      letGo();
    };
  }, [walking, go, root, turn]);

  /* a phone turned on its side may not have the room, and has it again when it is turned back */
  useEffect(() => {
    const el = root();
    let wait = 0;
    let reading: number | undefined;
    const again = () => {
      if (innerWidth === tried.current || !cramped.current || !el || "walk" in el.dataset) return;
      cramped.current = false;
      turn(true, reading);
    };
    /* a turning phone reports its new width and height one after the other */
    const settle = () => {
      clearTimeout(wait);
      wait = window.setTimeout(again, 250);
    };
    /* where the visitor reads, from before the page changed its width */
    const note = () => {
      if (!cramped.current || !el || innerWidth !== tried.current) return;
      const stops = stopsOf(el);
      reading = stops.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.4);
    };
    addEventListener("scroll", note, { passive: true });
    addEventListener("resize", settle);
    return () => {
      clearTimeout(wait);
      removeEventListener("scroll", note);
      removeEventListener("resize", settle);
    };
  }, [root, turn]);

  const choose = (walk: boolean) => {
    try {
      if (walk) localStorage.removeItem(READ_KEY);
      else localStorage.setItem(READ_KEY, "1");
    } catch {
      // storage blocked: it holds for this visit
    }
    setOffer(!walk);
    turn(walk);
  };

  return (
    <>
      <div className="gl-stage" data-up={up || undefined} aria-hidden="true" ref={stage} />
      {offer ? (
        <button className="gl-again more" type="button" onClick={() => choose(true)}>
          {words.walk}
        </button>
      ) : null}
      <nav className="gl-rail" aria-label={words.rail}>
        <button type="button" aria-label={words.before} onClick={() => go(at - 1)}>
          <Chevron back />
        </button>
        <ol>
          {WORKS.map((key, i) => (
            <li key={key}>
              <a href={`#${key}`} aria-current={at === i + 1 ? "step" : undefined}>
                {names[i]}
              </a>
            </li>
          ))}
          <li>
            <a href="#week" aria-current={at === WEEK ? "step" : undefined}>
              {words.week}
            </a>
          </li>
        </ol>
        <label className="gl-pick">
          <span className="gl-hide">{words.jump}</span>
          <select
            value={at}
            onChange={(e) => {
              const k = Number(e.target.value);
              if (k === STOPS) choose(false);
              else go(k);
            }}
          >
            <option value={0}>{words.rail}</option>
            {names.map((n, i) => (
              <option key={n} value={i + 1}>
                {n}
              </option>
            ))}
            <option value={WEEK}>{words.week}</option>
            {/* a phone has no room for the button below */}
            <option value={STOPS}>{words.read}</option>
          </select>
          <Chevron />
        </label>
        <button type="button" aria-label={words.after} onClick={() => go(at + 1)}>
          <Chevron />
        </button>
        <button className="gl-read" type="button" onClick={() => choose(false)}>
          {words.read}
        </button>
      </nav>
    </>
  );
}

/** The stops in the order they are walked: the entrance, the eight studies, the week. */
const stopsOf = (el: HTMLElement) => [
  ...el.querySelectorAll<HTMLElement>(".gl-stop"),
  document.getElementById("week")!,
];

/** The stop a link inside the page means, or -1. */
function stopOf(hash: string): number {
  if (hash === "#week") return WEEK;
  const k = WORKS.indexOf(hash.slice(1) as (typeof WORKS)[number]);
  return k < 0 ? -1 : k + 1;
}

/** One stop of the walk, in the page's pixels, by the size that does not change as a phone's bars hide. */
const step = (el: HTMLElement) => el.offsetHeight / (LAPS * STOPS) || innerHeight;
/** How far the page has scrolled, in stops. */
const scrolled = (el: HTMLElement) => (scrollY - el.offsetTop) / step(el);

/** True when the page before this one was ours, so going back stays on the site. */
function cameFromHere(): boolean {
  try {
    return history.length > 1 && new URL(document.referrer).origin === location.origin;
  } catch {
    return false;
  }
}
