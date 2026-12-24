"use client";

// The hall on the Research page (lib/gallery) and the ways through it: the page's own scrolling, the list of studies
// along the bottom, the arrows beside it, the left and right keys, and a sideways swipe. All of them only scroll the
// page to a stop, so nothing is ever taken over. The words are in ResearchSections.tsx and fade in at their stop.
//
// The section is either walked (data-walk) or read as a plain page. It is walked when this device can draw it and
// nothing asks for stillness; GALLERY_BOOT decides that before the first paint, and "Read it as a page" remembers
// the visitor's choice. If the hall cannot be drawn after all, the page turns to reading by itself.
import { useCallback, useEffect, useRef, useState } from "react";
import { letCanvasGo } from "@/lib/flight/gl";
import { zoomed } from "@/lib/flight/hold";
import { READ_KEY, walks } from "@/lib/gallery/boot";
import { WORKS, settled, spoken, stacked, type Room } from "@/lib/gallery/plan";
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

const LAST = WORKS.length;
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

  const root = useCallback(() => document.getElementById("top"), []);

  /** Scrolls the page to a stop of the walk. */
  const go = useCallback(
    (k: number, smooth = true) => {
      const el = root();
      if (!el) return;
      const to = Math.min(LAST, Math.max(0, k));
      const top = el.getBoundingClientRect().top + scrollY + to * step(el);
      /* a far jump dips and is there (lib/gallery/engine.ts); a step glides */
      const near = Math.abs(top - scrollY) < 2 * step(el);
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
      const stops = [...el.querySelectorAll<HTMLElement>(".gl-stop")];
      const here = walk
        ? (study ?? stops.findLastIndex((s) => s.getBoundingClientRect().top < line))
        : Math.round((scrollY - el.offsetTop) / step(el));
      const below = document.documentElement.scrollHeight - scrollY;
      const past = el.getBoundingClientRect().bottom < line;
      if (walk) el.dataset.walk = "";
      else delete el.dataset.walk;
      if (past)
        scrollTo({ top: document.documentElement.scrollHeight - below, behavior: "instant" });
      else if (walk) go(Math.max(0, here), false);
      else if (here > 0) stops[Math.min(here, LAST)].scrollIntoView({ behavior: "instant" });
      setWalking(walk);
    },
    [go, root]
  );

  useEffect(() => {
    const el = root();
    if (!el) return;
    /* a visit that came from another page without a full load did not run the boot script */
    if (!("booted" in el.dataset) && walks()) el.dataset.walk = "";
    const on = "walk" in el.dataset;
    setWalking(on);
    setOffer(!on && "WebGL2RenderingContext" in window && "DecompressionStream" in window);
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

  useEffect(() => {
    const el = root();
    const ks = document.getElementById("ks");
    if (!walking || !el || !stage.current || !ks) return;
    /* a canvas that was let go cannot draw again, so every walk has its own */
    const c = stage.current.appendChild(document.createElement("canvas"));
    const letGo = () => {
      letCanvasGo(c);
      c.remove();
    };
    let gone = false;
    let dispose = () => {};
    const pins = [...el.querySelectorAll<HTMLElement>(".gl-pin")];
    /* the words keep their size and a work takes the room they leave: on a small screen, or with larger text, the
       work gets smaller, and when there is no fair room left the page is read instead */
    const fit = () => {
      const says = [...el.querySelectorAll<HTMLElement>("li .gl-say")];
      const need = Math.max(
        ...says.map(
          (s) =>
            s.lastElementChild!.getBoundingClientRect().bottom -
            s.firstElementChild!.getBoundingClientRect().top
        )
      );
      const tall = pins[0].offsetHeight;
      const wide = c.clientWidth / c.clientHeight;
      let fits = need <= says[0].clientHeight + 1;
      if (stacked(wide)) {
        const low = Math.min(0.54 * tall, tall - RAIL - need);
        fits = low - BAR >= 140;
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
    const speak = (p: number) => {
      pins.forEach((pin, k) => {
        const on = spoken(k, p);
        pin.style.setProperty("--on", on.toFixed(3));
        pin.toggleAttribute("data-off", on < 0.5);
      });
      const k = Math.round(p);
      if (p >= 0) setAt(k);
      el.toggleAttribute("data-out", p > LAST + 0.3);
    };
    void import("@/lib/gallery/engine").then(
      async ({ Walk }) => {
        if (gone) return;
        await document.fonts?.ready;
        const family = getComputedStyle(ks).fontFamily;
        const walk = new Walk(c, family, {
          room: () => room.current,
          scrolled: () => (scrollY - el.offsetTop) / step(el),
          night: () => ks.dataset.mode === "dark",
          onReady: () => {
            setUp(true);
            ks.dataset.gallery = "ready";
          },
          onWalk: speak,
        });
        const mode = new MutationObserver(() => walk.wake());
        mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
        dispose = () => {
          mode.disconnect();
          walk.dispose();
        };
        if (gone) return dispose();
        const drawn = await walk.start();
        if (gone || drawn) return;
        ks.dataset.gallery = "no";
        turn(false);
        setOffer(false);
      },
      () => turn(false)
    );
    /* a link inside the page (the list, the week's studies) goes to the study's stop */
    const onLink = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
      const k = a ? WORKS.indexOf(a.hash.slice(1) as (typeof WORKS)[number]) : -1;
      if (k < 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      history.replaceState(null, "", a!.hash);
      go(k + 1);
    };
    const inside = () => {
      const r = el.getBoundingClientRect();
      return r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.9;
    };
    const now = () => Math.round((scrollY - el.offsetTop) / step(el));
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || !inside()) return;
      if ((e.target as Element).matches?.("input, select, textarea, [contenteditable]")) return;
      if (e.key === "ArrowRight") go(now() + 1);
      else if (e.key === "ArrowLeft") go(now() - 1);
    };
    /* the keyboard can reach a link that waits out of sight: walk to it */
    const onFocus = (e: FocusEvent) => {
      const pin = (e.target as Element).closest(".gl-pin");
      const k = pin ? pins.indexOf(pin as HTMLElement) : -1;
      if (k >= 0 && k !== now()) go(k, false);
    };
    /* a scroll that ends between two studies finishes its step; any new scroll takes over at once */
    let last = scrollY;
    let forward = true;
    let held = false;
    let idle = 0;
    const onScroll = () => {
      if (Math.abs(scrollY - last) > 1) forward = scrollY > last;
      last = scrollY;
      clearTimeout(idle);
      idle = window.setTimeout(settle, 170);
    };
    const settle = () => {
      if (held || zoomed()) return;
      const k = settled((scrollY - el.offsetTop) / step(el), forward);
      if (k !== null) go(k);
    };
    let from: [number, number, number] | null = null;
    const onDown = (e: TouchEvent) => {
      held = true;
      const t = e.touches[0];
      from = e.touches.length === 1 ? [t.clientX, t.clientY, performance.now()] : null;
    };
    const onUp = (e: TouchEvent) => {
      held = e.touches.length > 0;
      if (!held) onScroll();
      if (!from) return;
      const t = e.changedTouches[0];
      const [dx, dy] = [t.clientX - from[0], t.clientY - from[1]];
      if (
        Math.abs(dx) > 44 &&
        Math.abs(dx) > Math.abs(dy) * 1.8 &&
        performance.now() - from[2] < 700
      )
        go(now() + (dx < 0 ? 1 : -1));
      from = null;
    };
    addEventListener("resize", fit);
    document.addEventListener("click", onLink);
    addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("touchcancel", onUp, { passive: true });
    addEventListener("keydown", onKey);
    el.addEventListener("focusin", onFocus);
    el.addEventListener("touchstart", onDown, { passive: true });
    el.addEventListener("touchend", onUp, { passive: true });
    /* a link from elsewhere to one study */
    const onHash = () => {
      const k = WORKS.indexOf(location.hash.slice(1) as (typeof WORKS)[number]);
      if (k >= 0) go(k + 1, false);
    };
    onHash();
    addEventListener("hashchange", onHash);
    return () => {
      gone = true;
      dispose();
      setUp(false);
      delete ks.dataset.gallery;
      removeEventListener("resize", fit);
      document.removeEventListener("click", onLink);
      removeEventListener("hashchange", onHash);
      clearTimeout(idle);
      removeEventListener("scroll", onScroll);
      el.removeEventListener("touchcancel", onUp);
      removeEventListener("keydown", onKey);
      el.removeEventListener("focusin", onFocus);
      el.removeEventListener("touchstart", onDown);
      el.removeEventListener("touchend", onUp);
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
      const stops = [...el.querySelectorAll(".gl-stop")];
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
        <button
          type="button"
          aria-label={words.before}
          disabled={at < 1}
          onClick={() => go(at - 1)}
        >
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
        </ol>
        <label className="gl-pick">
          <span className="gl-hide">{words.jump}</span>
          <select
            value={at}
            onChange={(e) => {
              const k = Number(e.target.value);
              if (k > LAST) choose(false);
              else go(k);
            }}
          >
            <option value={0}>{words.rail}</option>
            {names.map((n, i) => (
              <option key={n} value={i + 1}>
                {n}
              </option>
            ))}
            {/* a phone has no room for the button below */}
            <option value={LAST + 1}>{words.read}</option>
          </select>
          <Chevron />
        </label>
        <button
          type="button"
          aria-label={at < LAST ? words.after : words.week}
          onClick={() =>
            at < LAST
              ? go(at + 1)
              : document.getElementById("week")?.scrollIntoView({ behavior: "smooth" })
          }
        >
          <Chevron />
        </button>
        <button className="gl-read" type="button" onClick={() => choose(false)}>
          {words.read}
        </button>
      </nav>
    </>
  );
}

/** One stop of the walk, in the page's pixels: a screen, by the size that does not change as a phone's bars hide. */
function step(el: HTMLElement): number {
  return el.offsetHeight / Number(el.style.getPropertyValue("--stops")) || innerHeight;
}
