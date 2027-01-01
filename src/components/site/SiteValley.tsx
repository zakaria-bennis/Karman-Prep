"use client";

// The background of the site: a snowy valley in three dimensions, drawn live (lib/valley; founder, 2026-12-23:
// "Build it into the site"). The home page flies along it as the page scrolls; every other page rests at the
// same first place (`rest`, founder, 2026-12-16: one world), where the mist, the cloud shadows and the blowing
// snow carry on. The guided forms (the sign-up questions, the reserve welcome) fly the same valley one answer
// at a time (`drive="steps"`, founder, 2026-12-19: no break from the home page): they send `karman:fly` with a
// place on the route, from 0 to 1, and leave it on the page as data-flown.
// At the foot of a page the camera comes down to a half-frozen lake where Karman's name stands in solid letters
// (lib/valley/lake; founder, 2026-12-24). The footer keeps an empty place for it (.ft-lake) with the drawn logo in
// it, which shows only where the lake cannot be drawn (data-lake="no" on #ks, foot.css), or when the page's scripts were
// so late that it is on the screen already: then it stays, and nothing rises over it.
// The sign-in and sign-up pages (`visit`) begin at the same first place and come down to our cabin in the village on
// the valley's floor (lib/valley/village; founder, 2026-12-28). A visitor who has just seen it, or who asked for less
// movement, starts there: arrive.ts decides before the first paint (data-arrive on #ks), so the photograph is the
// right one.
// It follows the page's light or dark switch (data-mode on #ks) and the footer's "Hold the painting still";
// reduced motion holds it still. It stops while the tab is hidden and holds its last picture while the page
// is pinched bigger (lib/flight/hold.ts). The engine loads in its own chunk after the page is up, so the
// words never wait for it. Behind the canvas is a photograph of the same place (SiteValley.module.css), seen
// from the first paint, all that is seen where a device cannot draw the valley, and seen again if the
// graphics card takes the canvas back while the page is open.
import { useEffect, useRef, useState } from "react";
import { keepCanvas, letCanvasGo } from "@/lib/flight/gl";
import { HELLO_AT } from "@/app/onboarding/_steps/shared";
import type { Kept } from "@/lib/gallery/way";
import { loadAhead } from "@/lib/themes/sky-turn";
import { afterIntro } from "./home/intro/after";
import { motionPaused } from "./live/motion";
import styles from "./SiteValley.module.css";

/** Where a page other than home rests on the route: the first place, the one in the photograph. */
const REST_AT = 0;

/** Our cabin is a megabyte. A wide screen asks for it with the page (SitePage.tsx); a phone asks here, once the
 *  sign-in form's own scripts have come, which used to share a slow connection with it (2026-12-31). */
function cabinNow() {
  const ahead = document.querySelector<HTMLLinkElement>("link[data-cabin]");
  if (!ahead || matchMedia(ahead.media).matches) return;
  const now = document.createElement("link");
  Object.assign(now, { rel: "preload", as: "fetch", crossOrigin: "", href: ahead.href });
  document.head.append(now);
}

export default function SiteValley({
  rest = false,
  drive = "scroll",
  visit,
}: {
  /** The sign-in or sign-up page: the camera comes down to our cabin (lib/valley/village). "desk": the tutor plan's
   *  welcome page, in the same room from the start. */
  visit?: "in" | "up" | "desk";
  rest?: boolean;
  /** "steps" when the page flies the valley itself, one answer at a time (a guided form). */
  drive?: "scroll" | "steps";
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const ks = document.getElementById("ks");
    if (!el || !ks) return;
    keepCanvas(el);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const still = () => reduce.matches || motionPaused();
    // the page's films and drawings pause with the background (.still-motion), and the words take the
    // glow of the light in the valley (painted.css)
    const mark = () => {
      ks.classList.toggle("still-motion", still());
      ks.dataset.light = ks.dataset.mode === "light" ? "day" : "night";
    };
    mark();
    let gone = false;
    // for the picture scripts and tests: the valley is drawn, or this device cannot draw it
    const ready = () => {
      ks.dataset.valley = "ready";
    };
    // it cannot: the photograph is all there is, so the switch's other one is fetched before it is pressed
    const undrawn = () => {
      lake(false);
      there();
      ready();
      const tall = matchMedia("(orientation: portrait)").matches ? "-tall" : "";
      loadAhead(
        `/valley/${visit ? `village/still-${visit}` : "still"}-${ks.dataset.mode === "light" ? "dusk" : "day"}${tall}.webp`
      );
    };
    let dispose: (() => void) | null = null;
    const steps = drive === "steps";
    const room = steps || visit ? null : ks.querySelector<HTMLElement>(".ft-lake");
    const lake = (drawn: boolean) => {
      ks.dataset.lake = drawn ? "up" : "no";
    };
    /* from here the drawn logo waits for word from the valley. (After nine seconds at the footer it came up by itself, and
       went again when the lake was ready at last; 2026-12-31.) */
    const flat = room?.querySelector(".k-logo");
    const seen =
      !!flat &&
      ks.dataset.lake !== "up" &&
      Number(getComputedStyle(flat).opacity) > 0 &&
      flat.getBoundingClientRect().top < innerHeight;
    if (!room || seen) lake(false);
    else ks.dataset.lake = "wait";
    const there = () => {
      if (!visit) return;
      ks.dataset.arrive = "there";
      if (visit !== "up") ks.dataset.inside = "";
      setPainted(false);
    };
    /* where a guided form is now: its last word (data-flown), or its hello until it has spoken */
    const flownNow = () => {
      const p = Number(ks.dataset.flown);
      return ks.dataset.flown && Number.isFinite(p) ? p : HELLO_AT;
    };
    if (visit) cabinNow();
    void Promise.all([import("@/lib/valley/engine"), afterIntro()]).then(([{ Flight }]) => {
      if (gone) return;
      const flight = new Flight(el, {
        still,
        night: () => ks.dataset.mode === "dark",
        onReady: () => {
          setPainted(true);
          ready();
        },
        // the graphics card took the canvas back: the photograph behind it shows until it draws again
        onLost: () => {
          setPainted(false);
          there();
        },
        rest: rest ? REST_AT : undefined,
        visit: visit && { page: visit, fly: ks.dataset.arrive === "far" },
        onInside: () => {
          ks.dataset.inside = "";
        },
        onCabin: (drawn) => {
          // it cannot be drawn: the photograph of it, not the empty valley
          if (!drawn) there();
          ks.dataset.cabin = drawn ? "up" : "no";
        },
        room: seen ? null : room,
        onLake: lake,
        // whatever else is made ready ahead waits until it stands (lib/gallery/way.ts)
        onWord: (stands) => {
          if (stands) ks.dataset.word = "up";
          else delete ks.dataset.word;
        },
        onDown: (down) => stage.current?.style.setProperty("--veil", String(1 - down)),
      });
      if (steps) flight.fly(flownNow());
      void flight.start().then((drawn) => {
        if (!drawn && !gone) undrawn();
      });
      const onFly = (e: Event) => {
        const p = (e as CustomEvent<number>).detail;
        flight.fly(typeof p === "number" && Number.isFinite(p) ? p : flownNow());
      };
      if (steps) document.addEventListener("karman:fly", onFly);
      const wake = () => {
        mark();
        flight.wake();
      };
      const mode = new MutationObserver(wake);
      mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
      document.addEventListener("karman:motion", wake);
      /* a page that is about to be left for the museum keeps what is behind its words (lib/gallery/way.ts) */
      const onKeep = (e: Event) => (e as CustomEvent<Kept>).detail.push(flight.picture());
      document.addEventListener("karman:keep", onKeep);
      reduce.addEventListener("change", wake);
      dispose = () => {
        mode.disconnect();
        document.removeEventListener("karman:motion", wake);
        document.removeEventListener("karman:keep", onKeep);
        document.removeEventListener("karman:fly", onFly);
        reduce.removeEventListener("change", wake);
        flight.dispose();
      };
    }, undrawn);
    return () => {
      gone = true;
      dispose?.();
      letCanvasGo(el);
    };
  }, [rest, drive, visit]);

  return (
    <div
      ref={stage}
      className={rest ? `${styles.stage} ${styles.rest}` : styles.stage}
      data-painted={painted || undefined}
      data-visit={visit}
      data-backdrop=""
      aria-hidden="true"
    >
      <canvas ref={canvas} className={styles.canvas} />
    </div>
  );
}
