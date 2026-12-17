"use client";

// The Library's first screen: one sky cut in two, Reading and Writing on one half and Math on the other
// (founder, 2026-11-15, chosen from three demos). The scene is heroes/splitSky.ts, a live three.js scene
// moved by GSAP. It is one canvas; the two choices are real buttons laid over it, so they work with a
// keyboard and a screen reader. A wide stage (desktop) sets the halves side by side; a tall one (phone)
// stacks them. Reduced motion holds the scene still and skips the exit.
import { useEffect, useRef, useState } from "react";
import type { Hero, Side, Stage } from "./heroes/stage";
import styles from "./hero.module.css";
import { SECTIONS, tally, type Section } from "./Library";
import { useSkills } from "./portalData";
import { buzz } from "./buzz";
import { useSeamDrag } from "./seamDrag";
import { useStill } from "@/lib/painting/useStill";
import { cover } from "@/lib/flight/hold";

export default function LibraryHero({
  onPick,
  onReady,
}: {
  onPick: (section: Section) => void;
  /** Once the sky is drawn and has faded in: the page that was held under it may go (ShellPage.tsx). */
  onReady?: () => void;
}) {
  const still = useStill();
  const DOMAINS = useSkills();
  /* the scene is built once; it reads the levels as they were when it was made */
  const mathAtStart = useRef(DOMAINS.Math);
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<{ hero: Hero; stage: Stage; run: (fn: () => void) => void } | null>(null);
  const leaving = useRef(false);
  const [ready, setReady] = useState(false);
  /* no WebGL: the plain night stands in for the scene, and the heading turns pale on it */
  const [plain, setPlain] = useState(false);
  const [leavingNow, setLeavingNow] = useState(false);
  /* while the sky fills the screen, the portal's landscape under it holds still (hold.ts) */
  const uncover = useRef(() => {});
  const heading = useRef<HTMLHeadingElement>(null);
  const upper = useRef<HTMLSpanElement>(null);
  const readyCall = useRef(onReady);
  useEffect(() => {
    readyCall.current = onReady;
  });
  /* the canvas fades in over 0.25 s (hero.module.css); the page under it goes once it has */
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => readyCall.current?.(), 300);
    return () => window.clearTimeout(t);
  }, [ready]);

  /* on a phone the book stands in the room between the heading and the Reading and Writing sign,
     whatever the screen's height, the text size or a sign that wraps (splitSky.ts room()) */
  useEffect(() => {
    const box = host.current;
    const head = heading.current;
    const sign = upper.current;
    if (!ready || !box || !head || !sign) return;
    const fit = () => {
      const top = box.getBoundingClientRect().top;
      live.current?.hero.room?.(
        head.getBoundingClientRect().bottom - top + 12,
        sign.getBoundingClientRect().top - top - 12
      );
    };
    fit();
    const watch = new ResizeObserver(fit);
    [box, head, sign].forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [ready]);

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    let gone = false;
    let undo = () => {};
    leaving.current = false;
    (async () => {
      const [{ createStage }, { gsap }, scene] = await Promise.all([
        import("./heroes/stage"),
        import("gsap"),
        import("./heroes/splitSky"),
      ]);
      if (gone) return;
      let stage: Stage;
      try {
        stage = createStage(box, still);
      } catch {
        // a browser that cannot draw WebGL keeps the plain sky: the heading and the two choices
        // still show, and choosing opens the subject at once (choose() with no scene)
        setPlain(true);
        setReady(true);
        return;
      }
      let hero!: Hero;
      const ctx = gsap.context(() => {
        // how much of Math is Proficient decides how many constellations are joined up
        const math = tally(mathAtStart.current.flatMap((d) => d.skills));
        hero = scene.build(stage, { mathShare: math[3] / math.reduce((a, b) => a + b, 0) });
      });
      stage.start();
      live.current = { hero, stage, run: (fn) => ctx.add(fn) };
      uncover.current = cover();
      setReady(true);
      undo = () => {
        uncover.current();
        live.current = null;
        ctx.revert();
        stage.dispose();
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
  };

  const choose = (side: Side) => {
    const now = live.current;
    if (leaving.current) return;
    if (!now || still) return onPick(SECTIONS[side]);
    leaving.current = true;
    setLeavingNow(true);
    // the sky is about to open onto the Library's own landscape: it draws again
    uncover.current();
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
      data-plain={plain || undefined}
      {...seam.handlers}
    >
      <div ref={host} className={styles.canvas} aria-hidden="true" />
      <h1 ref={heading} className={styles.heading}>
        Library
      </h1>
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
              <span ref={side === 0 ? upper : undefined} className={styles.plaque}>
                <span className={styles.words}>
                  <span className={styles.name}>{section}</span>
                  <span className={styles.meta}>
                    <b>{counts[3]}</b> of {total} skills Proficient
                  </span>
                  <span className={styles.band}>
                    <i style={{ width: `${(counts[3] / total) * 100}%` }} />
                  </span>
                </span>
                {/* on a phone, a round arrow says the sign is something to press */}
                <span className={styles.go} aria-hidden="true">
                  <svg viewBox="0 0 18 18" fill="none">
                    <path d="M6.5 3.5 12 9l-5.5 5.5" />
                  </svg>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
