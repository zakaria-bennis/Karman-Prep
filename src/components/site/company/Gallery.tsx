"use client";

// The museum on the Research page (lib/gallery) and the ways round it. One gesture is one exhibit, on or back
// (gesture.ts): a scroll, a swipe or a key. A finger that goes sideways has the hall under it from the first moment, and the
// words with it, and the hall goes on at its speed; up and down it scrolls words that are longer than their place. Back at the opening does nothing, and past the last exhibit the visitor rises
// out of the hall, as with "Leave", the one button that is always there. A keyboard and a screen reader also find two
// buttons for the way and one for the plain page. The words are in ResearchSections.tsx and fade in at their stop.
//
// The section is either walked (data-walk) or read as a plain page. It is walked when nothing asks for stillness;
// GALLERY_BOOT decides that before the first paint, and "Read it as a page" remembers the visitor's choice. Whoever asks
// for stillness reads, and can still step inside: there every step is a cut, and nothing moves.
import { useCallback, useEffect, useRef, useState } from "react";
import { READ_KEY, walks } from "@/lib/gallery/boot";
import { Slide, Steps, Swipe, Wheel, pressed, type Step } from "@/lib/gallery/gesture";
import { WORKS, clamp, smooth, spoken, stacked, stride, type Room } from "@/lib/gallery/plan";
import { zoomed } from "@/lib/flight/hold";
import { INTRO_SEEN } from "@/components/site/home/intro/boot";
import { Walk } from "@/lib/gallery/walk";
import { goBackUp, pageAbove } from "@/lib/gallery/way";
import { motionPaused } from "../live/motion";
import { ROUTES } from "../routes";

interface Words {
  way: string;
  before: string;
  after: string;
  read: string;
  walk: string;
  leave: string;
}

/** The page's own bar, and "Leave" at the foot, in pixels: a work and its words stand between them. */
const BAR = 92;
const FOOT = 84;
/** The least of a phone's screen that a work has, and the least its words have before the page is read instead. */
const WORK = 0.42;
const SAYS = 130;
/** A finger that comes down this close to the left edge is the browser's: its own way back. */
const EDGE = 20;
/** A finger that stays down no longer than this is a touch, in milliseconds. */
const TAP_MS = 350;

const stillness = () => matchMedia("(prefers-reduced-motion: reduce)").matches || motionPaused();

export default function Gallery({ words, names }: { words: Words; names: string[] }) {
  const stage = useRef<HTMLDivElement>(null);
  /** The ground under a phone's words: it stays while the exhibits go by. */
  const ground = useRef<HTMLDivElement>(null);
  const [walking, setWalking] = useState(false);
  /** Reading because the visitor asked, or because motion is held: the hall can be offered again. */
  const [offer, setOffer] = useState(false);
  const [up, setUp] = useState(false);
  const [at, setAt] = useState(0);

  /** Reading only because the words would not fit beside the works on this screen. */
  const cramped = useRef(false);
  /** The width at which that was last found out. */
  const tried = useRef(0);
  const room = useRef<Room>([0.12, 0.44]);
  /** Where the visitor is going. */
  const steps = useRef(new Steps(WORKS.length));
  const walker = useRef<Walk | null>(null);
  /** The hall stands, so a gesture can be answered; one made before that is answered then. */
  const open = useRef(false);
  const early = useRef<Step>(0);

  /** Up through the ceiling, while there is a hall to leave. */
  const rise = useRef<(() => Promise<void>) | null>(null);

  const root = useCallback(() => document.getElementById("top"), []);

  /** Back to the very place the visitor left; one who came from elsewhere, to the home page. */
  const leave = useRef<() => Promise<void>>(async () => {});

  /** One exhibit on, or back; past the last one, out. */
  const take = useCallback((step: Step) => {
    if (!open.current) return void (early.current = step);
    const walk = walker.current;
    if (walk && steps.current.ask(step, walk.left) === "out") return void leave.current();
    walk?.quick(stacked(innerWidth / innerHeight));
    walk?.wake();
  }, []);

  /** Turns the section over between walking and reading, and keeps the visitor at the same study. */
  const turn = useCallback(
    (walk: boolean, study?: number) => {
      const el = root();
      if (!el || walk === "walk" in el.dataset) return;
      const line = innerHeight * 0.4;
      const stops = stopsOf(el);
      const here = walk
        ? (study ?? stops.findLastIndex((s) => s.getBoundingClientRect().top < line))
        : steps.current.goal;
      if (walk) {
        el.dataset.walk = "";
        steps.current.to(Math.min(Math.max(0, here), WORKS.length));
        scrollTo({ top: 0, behavior: "instant" });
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
      if (!stillness()) return;
      turn(false);
      setOffer(true);
    };
    document.addEventListener("karman:motion", still);
    reduce.addEventListener("change", still);
    return () => {
      document.removeEventListener("karman:motion", still);
      reduce.removeEventListener("change", still);
    };
  }, [root, turn]);

  /* the logo, "Leave" and, in the hall, Escape and the step past the last exhibit */
  useEffect(() => {
    const came = cameFromHere();
    const arrived = history.length;
    /* links inside the page, read as a page, each add a step */
    const back = () => (came ? 1 + history.length - arrived : 0);
    leave.current = async () => {
      const up = stillness() ? null : rise.current;
      await up?.();
      try {
        /* rising is arrival enough: the home page's intro does not play after it */
        if (up) sessionStorage.setItem(INTRO_SEEN, "1");
      } catch {
        /* storage blocked: the intro plays */
      }
      goBackUp(back(), !!up);
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.("a.mark, a.gl-leave")) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      void leave.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !rise.current || e.defaultPrevented) return;
      if ((e.target as Element).matches?.("input, select, textarea")) return;
      /* an open menu closes first */
      if (document.querySelector('.hd [aria-expanded="true"]')) return;
      void leave.current();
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
    const veil = ground.current!;
    const pins = [...el.querySelectorAll<HTMLElement>(".gl-pin")];
    /* the words keep their size and a work takes the room they leave: on a small screen, or with larger text, the
       work gets smaller, and when there is no fair room left the page is read instead */
    const says = [...el.querySelectorAll<HTMLElement>("li .gl-say")];
    /** The pixels from one exhibit to the next, and whether the words stand below them. */
    let reach = 1;
    let below = false;
    const fit = () => {
      const needs = says.map(
        (s) =>
          s.lastElementChild!.getBoundingClientRect().bottom -
          s.firstElementChild!.getBoundingClientRect().top
      );
      says.forEach((s, i) => s.style.setProperty("--need", `${needs[i].toFixed(0)}px`));
      const wide = c.clientWidth / c.clientHeight;
      const need = Math.max(...needs);
      /* Safari can call a page it has just opened taller than what shows of it */
      const tall = Math.min(pins[0].offsetHeight, innerHeight);
      let fits = need <= tall - 2 * FOOT;
      if (stacked(wide)) {
        const low = clamp(tall - FOOT - need, WORK * tall, 0.6 * tall);
        const place = tall - FOOT - low;
        fits = low - BAR >= 120 && place >= Math.min(need, SAYS);
        says.forEach((s, i) => s.toggleAttribute("data-long", needs[i] > place + 1));
        el.style.setProperty("--split", `${low.toFixed(0)}px`);
        room.current = [BAR / c.clientHeight, (low - 14) / c.clientHeight];
        reach = stride(wide, room.current) * c.clientWidth;
      } else {
        says.forEach((s) => s.removeAttribute("data-long"));
        reach = stride(wide, room.current) * c.clientWidth;
      }
      below = stacked(wide);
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
    /* words that have been scrolled fade at their upper edge too */
    const past = (e: Event) => {
      const s = e.target as HTMLElement;
      s.toggleAttribute("data-past", s.scrollTop > 2);
    };
    says.forEach((s) => s.addEventListener("scroll", past, { passive: true }));
    const speak = (p: number) => {
      pins.forEach((pin, k) => {
        const on = spoken(k, p);
        pin.style.setProperty("--on", on.toFixed(3));
        pin.toggleAttribute("data-off", on < 0.5);
        /* on a phone they go along with the wall */
        const say = pin.querySelector<HTMLElement>(".gl-say")!;
        const by = below && p >= -0.5 && on > 0 ? (k - p) * reach : 0;
        say.style.translate = by ? `${by.toFixed(1)}px 0` : "";
      });
      if (p >= -0.5) veil.style.opacity = below ? smooth((p - 0.1) / 0.35).toFixed(3) : "0";
      setAt(Math.max(0, Math.round(p)));
    };
    /* the address names the study the visitor stands at, so a fresh load and the browser's Back find it again */
    const name = () => {
      const k = steps.current.goal;
      const url = k ? `#${WORKS[k - 1]}` : location.pathname + location.search;
      if (location.hash !== (k ? url : "")) history.replaceState(history.state, "", url);
    };
    let above: HTMLElement | null = null;
    let later = 0;
    const walk = new Walk(c, {
      room: () => room.current,
      still: stillness,
      night: () => ks.dataset.mode === "dark",
      goal: () => steps.current.goal,
      onReady: () => {
        setUp(true);
        ks.dataset.gallery = "ready";
        open.current = true;
        const asked = early.current;
        early.current = 0;
        if (asked) take(asked);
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
      onWalk: (p) => {
        speak(p);
        if (walk.left < 0.02) name();
        if (steps.current.arrive(walk.left)) walk.wake();
      },
    });
    walker.current = walk;
    /* a link from elsewhere to one study */
    const onHash = () => {
      const k = WORKS.indexOf(location.hash.slice(1) as (typeof WORKS)[number]) + 1;
      if (k) steps.current.to(k);
      walk.wake();
    };
    onHash();
    speak(steps.current.goal);
    void walk.start().then((stands) => {
      /* no graphics card: the same words as a plain page, with photographs of the exhibits */
      if (!stands && c.isConnected) turn(false);
    });
    /* the page's own menu and a page pinched bigger keep their keys and gestures */
    const busy = (t: EventTarget | null) =>
      ks.dataset.way === "rise" ||
      zoomed() ||
      !!document.querySelector('.hd [aria-expanded="true"]') ||
      !!(t as Element | null)?.closest?.(".sheet, .kc");
    const onKey = (e: KeyboardEvent) => {
      const step = pressed(e);
      const on = e.target as Element;
      if (!step || busy(on) || on.matches?.("input, textarea, [contenteditable]")) return;
      /* a space presses the button or link it stands on */
      if (e.key === " " && on.matches?.("a, button")) return;
      e.preventDefault();
      if (!e.repeat) take(step);
    };
    const wheel = new Wheel();
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || busy(e.target)) return;
      const size = [1, 16, innerHeight][e.deltaMode] ?? 1;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const step = wheel.turn(d * size, e.timeStamp, walk.heldUp);
      if (step) take(step);
    };
    /* a finger: sideways it has the hall, up or down it scrolls words longer than their place, and where there is nothing
       to scroll it is one step, as it was before it could slide */
    const swipe = new Swipe();
    const slide = new Slide(WORKS.length);
    let from: { x: number; y: number; at: number; on: Element; scrolls: boolean } | null = null;
    const letGoOf = (goal?: number, pace = 0) => {
      if (goal !== undefined) steps.current.to(goal);
      walk.fling(pace);
    };
    const onDown = (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      const on = e.target as Element;
      const mine = open.current && !busy(on) && x >= EDGE && e.touches.length === 1;
      /* a second finger, or someone else's: what was held goes home */
      letGoOf();
      swipe.down(x, y, mine ? 1 : 0);
      const now = performance.now();
      slide.down(x, y, now, mine && !stillness() ? 1 : 0, walk.place, reach);
      from = mine ? { x, y, at: now, on, scrolls: !!on.closest("[data-long]") } : null;
      /* on the way, the hall stops under the finger, as anything that is caught does */
      if (mine && !stillness() && walk.left > 0.02) walk.hold(walk.place);
    };
    const onDrag = (e: TouchEvent) => {
      if (!from || e.touches.length > 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      const grip = slide.move(x, y, performance.now());
      if (grip === "slides") {
        if (e.cancelable) e.preventDefault();
        return walk.hold(slide.place);
      }
      const [dx, dy] = [Math.abs(x - from.x), Math.abs(y - from.y)];
      if (from.scrolls && dy > dx) return letGoOf();
      if (e.cancelable) e.preventDefault();
      if (grip === "wait" && !stillness()) return;
      const step = swipe.move(x, y);
      if (!step) return;
      letGoOf();
      take(step);
    };
    const onUp = (e: TouchEvent) => {
      if (!from || e.touches.length) return;
      const now = performance.now();
      const { x, y, at, on } = from;
      from = null;
      const { clientX, clientY } = e.changedTouches[0];
      const end = slide.up(now);
      if (end) {
        letGoOf(end.goal, end.pace);
        if (end.out) void leave.current();
        return;
      }
      letGoOf();
      const moved = Math.hypot(clientX - x, clientY - y) > 8;
      if (moved || now - at > TAP_MS || on.closest("a, button, .gl-say, .hd")) return;
      if (!stillness()) walk.touch((x / innerWidth) * 2 - 1, (y / innerHeight) * 2 - 1);
    };
    /* the browser took the finger over: its own way back, a call coming in */
    const onLost = () => {
      from = null;
      slide.up(performance.now());
      letGoOf();
    };
    /* before the browser keeps this page: its own Forward button finds the visitor standing in the hall */
    const onHide = () => {
      if (ks.dataset.way !== "rise") return;
      delete ks.dataset.way;
      above?.remove();
      above = null;
      walk.settle();
    };
    addEventListener("pagehide", onHide);
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("keydown", onKey);
    addEventListener("touchstart", onDown, { passive: true });
    addEventListener("touchmove", onDrag, { passive: false });
    addEventListener("touchend", onUp, { passive: true });
    addEventListener("touchcancel", onLost, { passive: true });
    addEventListener("hashchange", onHash);
    return () => {
      walk.dispose();
      walker.current = null;
      open.current = false;
      setUp(false);
      delete ks.dataset.gallery;
      rise.current = null;
      sized.disconnect();
      removeEventListener("resize", fit);
      removeEventListener("pagehide", onHide);
      clearTimeout(later);
      above?.remove();
      removeEventListener("hashchange", onHash);
      removeEventListener("wheel", onWheel);
      removeEventListener("keydown", onKey);
      removeEventListener("touchstart", onDown);
      removeEventListener("touchmove", onDrag);
      removeEventListener("touchend", onUp);
      removeEventListener("touchcancel", onLost);
      pins.forEach((p) => {
        p.style.removeProperty("--on");
        p.removeAttribute("data-off");
        p.querySelector<HTMLElement>(".gl-say")!.style.translate = "";
      });
      says.forEach((s) => {
        s.removeAttribute("data-long");
        s.removeAttribute("data-past");
        s.removeEventListener("scroll", past);
      });
      letGo();
    };
  }, [walking, take, root, turn]);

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
      <div className="gl-ground" aria-hidden="true" ref={ground} />
      <p className="gl-hide" aria-live="polite">
        {walking && at ? names[at - 1] : ""}
      </p>
      <a className="gl-leave" href={ROUTES.home}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 19.5V5M5.2 11.6 12 4.8l6.8 6.8" />
        </svg>
        {words.leave}
      </a>
      {offer ? (
        <button className="gl-again more" type="button" onClick={() => choose(true)}>
          {words.walk}
        </button>
      ) : null}
      {/* seen only while the keyboard is on it */}
      <nav className="gl-way" aria-label={words.way}>
        <button type="button" aria-disabled={!at} onClick={() => take(-1)}>
          {words.before}
        </button>
        <button type="button" onClick={() => take(1)}>
          {at === WORKS.length ? words.leave : words.after}
        </button>
        <button type="button" onClick={() => choose(false)}>
          {words.read}
        </button>
      </nav>
    </>
  );
}

/** The stops in the order they are read: the opening, the studies, the week. */
const stopsOf = (el: HTMLElement) => [
  ...el.querySelectorAll<HTMLElement>(".gl-stop"),
  document.getElementById("week")!,
];

/** True when the page before this one was ours, so going back stays on the site. */
function cameFromHere(): boolean {
  try {
    return history.length > 1 && new URL(document.referrer).origin === location.origin;
  } catch {
    return false;
  }
}
