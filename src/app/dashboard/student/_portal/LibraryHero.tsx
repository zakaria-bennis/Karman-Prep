"use client";

// The Library's first screen: one sky cut in two, Reading and Writing on one half and Math on the other
// (founder, 2026-11-15, chosen from three demos). The scene is heroes/splitSky.ts, a live three.js scene
// moved by GSAP. It is one canvas; the two choices are real buttons laid over it, so they work with a
// keyboard and a screen reader. A wide stage (desktop) sets the halves side by side; a tall one (phone)
// stacks them. Reduced motion holds the scene still and skips the exit.
import { startTransition, useLayoutEffect, useRef, useState } from "react";
import type { Hero, Side, Stage } from "./heroes/stage";
import { hasSky, makeSky, putBack, takeSky } from "./heroes/ready";
import styles from "./hero.module.css";
import { SECTIONS, tally, type Section } from "./Library";
import { useSkills } from "./portalData";
import { buzz, chosen, ping, rustle, whoosh } from "./sound";
import { useSeamDrag } from "./seamDrag";
import { useStill } from "@/lib/painting/useStill";
import { cover } from "@/lib/flight/hold";

export default function LibraryHero({
  onPick,
  onOpening,
}: {
  onPick: (section: Section) => void;
  /** A side was chosen and the sky has begun to leave: the page under it may be drawn now, unseen,
   *  so it is ready the moment the sky hands over (onPick). */
  onOpening: (section: Section) => void;
}) {
  const still = useStill();
  const DOMAINS = useSkills();
  /* the scene is built once; it reads the levels as they were when it was made */
  const mathAtStart = useRef(DOMAINS.Math);
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<{ hero: Hero; stage: Stage; run: (fn: () => void) => void } | null>(null);
  const leaving = useRef(false);
  const [ready, setReady] = useState(false);
  /* a sky built ahead of the press (heroes/ready.ts) is shown without the canvas's fade */
  const [drawn] = useState(() => hasSky(still));
  const [leavingNow, setLeavingNow] = useState(false);
  /* while the sky fills the screen, the portal's landscape under it holds still (hold.ts) */
  const uncover = useRef(() => {});

  // before the page paints, so a sky built ahead is on screen in the same frame as the page; any other
  // sky enters as it always has, once the page has painted, the canvas fading in
  useLayoutEffect(() => {
    const box = host.current;
    if (!box) return;
    let gone = false;
    let undo = () => {};
    leaving.current = false;
    const early = hasSky(still);
    (async () => {
      if (!early) {
        await new Promise((go) => requestAnimationFrame(() => setTimeout(go, 0)));
        if (gone) return;
      }
      // built when the Library was pressed (heroes/ready.ts), or ahead of the press, or here when it
      // opened another way
      let sky = takeSky(still);
      if (!sky) {
        await makeSky(mathAtStart.current, still).catch(() => {});
        if (gone) return;
        sky = takeSky(still);
      }
      // a browser that cannot draw WebGL keeps the plain sky: the heading and the two choices still
      // show, and choosing opens the subject at once (choose() with no scene)
      if (!sky) return setReady(true);
      const shown = sky;
      const { stage, hero, ctx } = shown;
      stage.start(box);
      live.current = { hero, stage, run: (fn) => ctx.add(fn) };
      uncover.current = cover();
      const begin = () => {
        shown.play();
        setReady(true);
      };
      // a sky built ahead starts its entrance on the first frame painted, so none of it plays unseen
      // while the page is still being put together
      const first = early ? requestAnimationFrame(begin) : 0;
      if (!early) begin();
      undo = () => {
        cancelAnimationFrame(first);
        uncover.current();
        live.current = null;
        putBack(shown, !leaving.current);
      };
    })();
    return () => {
      gone = true;
      undo();
      setReady(false);
    };
  }, [still]);

  const hover = (side: Side | null) => {
    const now = live.current;
    if (!now || leaving.current) return;
    now.run(() => now.hero.hover(side));
    if (side === 0) rustle();
    if (side === 1) ping();
  };

  const choose = (side: Side) => {
    const now = live.current;
    if (leaving.current) return;
    if (!now || still) return onPick(SECTIONS[side]);
    leaving.current = true;
    setLeavingNow(true);
    // drawn as a transition, so the page's first render never holds up the flight's frames
    startTransition(() => onOpening(SECTIONS[side]));
    // the sky is about to open onto the Library's own landscape: it draws again
    uncover.current();
    whoosh();
    chosen();
    buzz(14);
    now.run(() => now.hero.choose(side, () => onPick(SECTIONS[side])));
  };

  /* the split sky can be dragged: the seam follows one finger, and letting go far enough over
     chooses (seamDrag.ts); a pinch puts it back */
  const seam = useSeamDrag(() => {
    const now = live.current;
    const drag = now?.hero.drag;
    if (!now || !drag || leaving.current) return null;
    return {
      drag: (at, back) => {
        let side = null as Side | null;
        now.run(() => {
          side = drag(at, back);
        });
        return side;
      },
      toWorld: (x, y) => now.stage.toWorld(x, y),
    };
  }, choose);

  return (
    <div
      className={styles.hero}
      data-leaving={leavingNow || undefined}
      data-ready={ready || undefined}
      data-drawn={drawn || undefined}
      {...seam.handlers}
    >
      <div ref={host} className={styles.canvas} aria-hidden="true" />
      <h1 className={styles.heading}>Library</h1>
      <div className={styles.picks}>
        {SECTIONS.map((section, i) => {
          const side = i as Side;
          const counts = tally(DOMAINS[section].flatMap((d) => d.skills));
          const total = counts.reduce((a, b) => a + b, 0);
          return (
            <button
              key={section}
              type="button"
              className={styles.pick}
              data-side={side}
              onClick={(e) => {
                // a drag, or a two-finger touch, that ended on the button is not a press
                if (e.detail > 0 && seam.spentPress()) return;
                choose(side);
              }}
              onPointerEnter={(e) => e.pointerType === "mouse" && hover(side)}
              onPointerLeave={(e) => e.pointerType === "mouse" && hover(null)}
              onFocus={() => hover(side)}
              onBlur={() => hover(null)}
            >
              <span className={styles.plaque}>
                <span className={styles.name}>{section}</span>
                <span className={styles.meta}>
                  <b>{counts[3]}</b> of {total} skills Proficient
                </span>
                <span className={styles.band}>
                  <i style={{ width: `${(counts[3] / total) * 100}%` }} />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
