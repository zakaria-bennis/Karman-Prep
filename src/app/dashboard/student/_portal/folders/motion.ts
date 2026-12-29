/*
 * How a skills folder moves (founder, 2026-12-25: the cards behind slide out sideways, "just enough to give some
 * feedback that this is clickable"). One folder has two springs: `open` (0 closed, 1 open) and `slide` (0 at rest,
 * 1 slid out). Where every card, every name and the folder's edge stand is worked out from those two numbers alone, so
 * opening and closing run the same path, and either can turn round at any moment without a jump.
 *
 * The stack's sizes are in skillShelves.module.css, as custom properties on the list of folders. The shelf is measured:
 * each card is drawn as large as its place there, and stands smaller in the stack.
 */
export interface Spring {
  x: number;
  to: number;
  /** Goes to `to` in about this many seconds, without a bounce. */
  set(to: number, seconds: number): void;
  jump(to: number): void;
  /** Moves on by `dt` ms. True while it moves. */
  step(dt: number): boolean;
}

export function spring(from: number): Spring {
  let v = 0;
  let stiff = 1;
  let damp = 1;
  return {
    x: from,
    to: from,
    set(to, seconds) {
      this.to = to;
      stiff = ((2 * Math.PI) / seconds) ** 2;
      damp = 2 * Math.sqrt(stiff);
    },
    jump(to) {
      this.x = this.to = to;
      v = 0;
    },
    step(dt) {
      if (this.x === this.to && !v) return false;
      for (let left = dt; left > 0; left -= 2) {
        const h = Math.min(2, left) / 1000;
        v += (stiff * (this.to - this.x) - damp * v) * h;
        this.x += v * h;
      }
      if (Math.abs(this.to - this.x) < 5e-4 && Math.abs(v) < 5e-3) this.jump(this.to);
      return true;
    },
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How far `t` is through the stretch from a to b. */
const part = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

export interface Sizes {
  /** How wide a card is in the stack. */
  small: number;
  pad: number;
  /** From one card to the next, at rest and slid out, and how far the stack lifts. */
  rest: number;
  out: number;
  lift: number;
}

/** A card's place on the shelf: its middle, from the folder's top left corner, and its width. */
export interface Spot {
  x: number;
  y: number;
  wide: number;
}

export interface Place {
  x: number;
  y: number;
  scale: number;
  /** How far its name and its Start show. */
  words: number;
}

/** Where each card stands, between the stack and its place on the shelf. */
export function places(
  open: number,
  slide: number,
  head: number,
  spots: readonly Spot[],
  z: Sizes
): Place[] {
  const out = slide * (1 - part(open, 0, 0.35));
  const step = mix(z.rest, z.out, out);
  return spots.map((spot, i) => {
    // the card in front leaves first; the ones behind are dealt out from under it
    const gone = part(open, i * 0.07, 1 - (spots.length - 1 - i) * 0.03);
    return {
      x: mix(z.pad + z.small / 2 + i * step, spot.x, gone),
      y: mix(head / 2 - z.lift * out, spot.y, gone),
      scale: mix(z.small / spot.wide, 1, gone),
      words: part(gone, 0.62, 1),
    };
  });
}

interface Folder {
  el: HTMLElement;
  slot: HTMLElement;
  head: HTMLElement;
  body: HTMLElement;
  list: HTMLElement;
  title: HTMLElement;
  chevron: HTMLElement;
  cards: HTMLElement[];
  fades: HTMLElement[][];
  open: Spring;
  slide: Spring;
  tall: number;
  headTall: number;
  spots: Spot[];
  places: HTMLElement[];
  /** How far the folder's name goes when the cards have left. */
  shift: number;
}

export interface Folders {
  toggle(at: number, open: boolean): void;
  stop(): void;
}

/** Runs the folders inside `host`, on a page that scrolls with the window. */
export function runFolders(host: HTMLElement, { still }: { still: boolean }): Folders {
  /* all of the page the folders are on: it can be held at a length, and its foot is kept clear of the phone's bar */
  const page = host.closest("main") ?? document.body;
  const all = (el: Element, part: string) => [
    ...el.querySelectorAll<HTMLElement>(`[data-part="${part}"]`),
  ];
  const folders: Folder[] = all(host, "folder").map((el) => {
    const one = (name: string) => all(el, name)[0];
    const from = one("head").getAttribute("aria-expanded") === "true" ? 1 : 0;
    return {
      el,
      slot: one("slot"),
      head: one("head"),
      body: one("body"),
      list: one("list"),
      title: one("title"),
      chevron: one("chevron"),
      cards: all(el, "card"),
      fades: all(el, "cell").map((cell) => all(cell, "fade")),
      places: all(el, "place"),
      open: spring(from),
      slide: spring(0),
      tall: 0,
      headTall: 0,
      spots: [],
      shift: 0,
    };
  });
  let sizes: Sizes;

  /* Settings, Text size draws the page larger or smaller than the window it scrolls in */
  const larger = () => host.getBoundingClientRect().width / host.offsetWidth || 1;

  const measure = () => {
    const css = getComputedStyle(host);
    const px = (name: string) => parseFloat(css.getPropertyValue(name)) || 0;
    sizes = {
      small: px("--small"),
      pad: px("--pad"),
      rest: px("--rest"),
      out: px("--out-step"),
      lift: px("--lift"),
    };
    for (const f of folders) {
      f.headTall = f.head.offsetHeight;
      f.tall = f.list.offsetHeight;
      f.shift = f.slot.offsetWidth + px("--gap");
      const from = f.el.getBoundingClientRect();
      const k = larger();
      f.spots = f.places.map((place, i) => {
        const at = place.getBoundingClientRect();
        // nothing is laid out yet (a hidden page): the card keeps the stack's size
        const wide = place.offsetWidth || sizes.small;
        f.cards[i].style.width = `${wide}px`;
        return {
          x: (at.left - from.left) / k + wide / 2,
          y: (at.top - from.top) / k + wide * 0.7,
          wide,
        };
      });
    }
  };

  const draw = (f: Folder) => {
    const p = f.open.x;
    f.body.style.height = `${f.tall * p}px`;
    places(p, f.slide.x, f.headTall, f.spots, sizes).forEach((at, i) => {
      const x = at.x - f.spots[i].wide / 2;
      const y = at.y - f.spots[i].wide * 0.7;
      f.cards[i].style.transform = `translate3d(${x}px,${y}px,0) scale(${at.scale})`;
      for (const el of f.fades[i]) {
        el.style.opacity = `${at.words}`;
        el.style.transform = at.words < 1 ? `translateY(${(1 - at.words) * -8}px)` : "";
      }
    });
    // the name takes the place the cards leave, once they are out of its way
    const go = part(p, 0.4, 1);
    f.title.style.transform = `translateX(${-f.shift * go * go * (3 - 2 * go)}px)`;
    f.chevron.style.transform = `rotate(${p * 90}deg)`;
  };

  /* a folder that opens past the bottom edge takes the page with it, and back again when it is turned round */
  let follow: { f: Folder; from: number; by: number } | null = null;
  let frame = 0;
  let last = 0;
  const run = () => {
    if (frame) return;
    last = performance.now();
    const next = (now: number) => {
      const dt = Math.min(40, Math.max(0, now - last));
      last = now;
      let on = false;
      for (const f of folders) {
        const [a, b] = [f.open.step(dt), f.slide.step(dt)];
        if (!a && !b) continue;
        draw(f);
        on = true;
      }
      if (follow) {
        const { f, from, by } = follow;
        window.scrollTo({ top: from + by * part(f.open.x, 0, 1), behavior: "instant" });
        if (f.open.x === f.open.to) follow = null;
      }
      frame = on ? requestAnimationFrame(next) : 0;
    };
    frame = requestAnimationFrame(next);
  };
  const slide = (f: Folder, to: 0 | 1) => {
    if (still) return;
    f.slide.set(to, to ? 0.26 : 0.46);
    run();
  };

  /* a page that gets shorter would slide down under the mouse and put it on another folder: it keeps its length
     until the reader scrolls */
  const hold = () => {
    page.style.minHeight = `${(window.scrollY + window.innerHeight) / larger()}px`;
  };

  const ends = new AbortController();
  const heard = { signal: ends.signal, passive: true };
  const listen = <K extends keyof HTMLElementEventMap>(
    el: HTMLElement,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void
  ) => el.addEventListener(type, fn, heard);
  window.addEventListener("scroll", () => page.style.minHeight && !frame && hold(), heard);
  for (const type of ["wheel", "touchmove"] as const)
    window.addEventListener(type, () => void (follow = null), heard);
  for (const f of folders) {
    listen(f.head, "pointerenter", (e) => e.pointerType === "mouse" && slide(f, 1));
    listen(f.head, "pointerleave", () => slide(f, 0));
    // a finger: the stack slides out under it while it presses
    listen(f.head, "pointerdown", (e) => e.pointerType !== "mouse" && slide(f, 1));
    for (const type of ["pointerup", "pointercancel"] as const)
      listen(f.head, type, (e) => e.pointerType !== "mouse" && slide(f, 0));
    listen(f.head, "focus", () => f.head.matches(":focus-visible") && slide(f, 1));
    listen(f.head, "blur", () => slide(f, 0));
  }

  measure();
  folders.forEach(draw);
  /* a turned phone, a larger text size, a font that arrives late */
  let wide = 0;
  const sized = new ResizeObserver((marks) => {
    // the whole list grows with every frame of a folder that opens: only its width asks for new sizes
    if (host.clientWidth === wide && marks.every((m) => m.target === host)) return;
    wide = host.clientWidth;
    measure();
    folders.forEach(draw);
  });
  sized.observe(host);
  for (const f of folders) for (const el of [f.head, f.list]) sized.observe(el);

  /* a finger has nothing to rest on a stack with: each one slides out once as it comes up the screen, then settles */
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  let waiting = 0;
  const seen =
    !still && matchMedia("(hover: none)").matches
      ? new IntersectionObserver(
          (marks) => {
            for (const m of marks) {
              if (!m.isIntersecting) continue;
              seen?.unobserve(m.target);
              const f = folders.find((x) => x.head === m.target);
              if (!f || f.open.to) continue;
              const at = 120 + 110 * waiting++;
              later(() => slide(f, 1), at);
              later(() => {
                slide(f, 0);
                waiting = 0;
              }, at + 520);
            }
          },
          { rootMargin: "0px 0px -96px 0px", threshold: 0.9 }
        )
      : null;
  for (const f of folders) seen?.observe(f.head);

  return {
    toggle(at, open) {
      const f = folders[at];
      if (still) {
        f.open.jump(open ? 1 : 0);
        draw(f);
        if (open) f.list.animate?.([{ opacity: 0.4 }, { opacity: 1 }], { duration: 160 });
      } else f.open.set(open ? 1 : 0, open ? 0.62 : 0.5);
      if (!open) hold();
      if (follow?.f !== f) follow = null;
      if (open && !follow) {
        const top = f.head.getBoundingClientRect().top;
        const foot = parseFloat(getComputedStyle(page).paddingBottom) || 0;
        const over = top + (f.headTall + f.tall + foot) * larger() - window.innerHeight;
        const by = Math.min(over, top - 14);
        if (by > 0 && still) window.scrollBy({ top: by, behavior: "instant" });
        else if (by > 0) follow = { f, from: window.scrollY, by };
      }
      if (!still) run();
    },
    stop() {
      ends.abort();
      sized.disconnect();
      seen?.disconnect();
      timers.forEach((t) => clearTimeout(t));
      cancelAnimationFrame(frame);
      page.style.minHeight = "";
    },
  };
}
