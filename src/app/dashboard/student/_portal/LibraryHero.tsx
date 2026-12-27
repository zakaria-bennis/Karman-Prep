"use client";

// The Library's first screen: one country cut in two, Reading and Writing at sunset on one half and Math at night
// on the other (founder, 2026-11-15; its land redrawn 2026-12-23). There are three ways in, by how much the student
// wants to choose (founder, 2026-12-23):
//   Start            begins the set their study plan asks for in that subject, or one on a weak skill
//   Skills           opens the subject's skills by domain, over that half of the scene (LibrarySkills.tsx)
//   Full library     opens the subject's whole library, and so does the scene itself
// The scene is heroes/splitSky.ts, moved by GSAP; the choices are real buttons laid over it, so they work with a
// keyboard and a screen reader. A wide stage (desktop) sets the halves side by side; a tall one (phone) stacks them.
// Reduced motion holds the scene still and skips the exit.
// The scene takes a moment to build, so the page never waits for it: its name and its signs stand on a small still
// picture of the same scene from the first paint (firstSky.module.css), every choice works there, and the live scene
// opens over it. A browser that cannot draw WebGL, or has no graphics card for it, ends on a sharp still of the whole
// scene instead, fetched only then.
import { useEffect, useRef, useState } from "react";
import { loadMotion, loadPress, loadScene, loadStage } from "./heroes/load";
import type { Hero, Side, Stage } from "./heroes/stage";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./hero.module.css";
import firstSky from "./firstSky.module.css";
import { SECTIONS, tally, type Section } from "./Library";
import { STRONG_LEVEL } from "@/lib/play/mastery";
import type { NextSet } from "@/lib/skills/next-set";
import { useSkills } from "./portalData";
import { useTabHome } from "./tabHome";
import { useNextSets } from "./useNextSets";
import { LibrarySkills } from "./LibrarySkills";
import { NextUp } from "./LibrarySign";
import type { OpenSkill } from "./SkillPage";
import { TOP, TOP_DOWN, type Skill } from "./skills72";
import { buzz } from "./buzz";
import { useSeamDrag } from "./seamDrag";
import { useStill } from "@/lib/painting/useStill";
import { cover, make } from "@/lib/flight/hold";
import { breathe } from "@/lib/perf/breathe";

/** The scene at rest, in the three shapes it is laid out in: both halves, or the one whose subject is open
 *  (scripts/dev/library-stills.mjs). It comes in over what is there once it has all arrived. */
function SharpStill({ half }: { half: Side | null }) {
  const [here, setHere] = useState(false);
  const of = (shape: string) =>
    `/library/still/${shape}${half === null ? "" : ["-reading", "-math"][half]}.webp`;
  return (
    <picture>
      <source media="(min-aspect-ratio: 19/20)" srcSet={of("wide")} />
      <source media="(min-width: 700px)" srcSet={of("tablet")} />
      <img
        className={firstSky.sharp}
        src={of("phone")}
        alt=""
        decoding="async"
        draggable={false}
        data-here={here || undefined}
        onLoad={() => setHere(true)}
      />
    </picture>
  );
}

export default function LibraryHero({
  onPick,
  onSkill,
}: {
  onPick: (section: Section) => void;
  onSkill: (section: Section, skill: OpenSkill) => void;
}) {
  const still = useStill();
  const DOMAINS = useSkills();
  const { next, start, layer } = useNextSets();
  /* the scene is built once; it reads the levels as they were when it was made */
  const mathAtStart = useRef(DOMAINS.Math);
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<{ hero: Hero; stage: Stage; run: (fn: () => void) => void } | null>(null);
  const leaving = useRef(false);
  /* nothing more is coming: the live scene stands, or the still picture stays */
  const [ready, setReady] = useState<"scene" | "still" | null>(null);
  const [leavingNow, setLeavingNow] = useState(false);
  /* from the first paint this page fills the screen: the portal's landscape under it holds still (hold.ts) */
  const uncover = useRef(() => {});
  /* the subject whose skills are open over its half */
  const [inside, setInside] = useState<Side | null>(null);
  const signs = useRef<(HTMLButtonElement | null)[]>([]);
  /* what is open now, for a scene that comes up after it was opened */
  const insideNow = useRef(inside);
  useEffect(() => {
    insideNow.current = inside;
  });

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    let gone = false;
    let stage: Stage | undefined;
    let hero: Hero | undefined;
    let ctx: gsap.Context | undefined;
    const drop = () => {
      live.current = null;
      ctx?.revert();
      hero?.dispose();
      stage?.dispose();
    };
    leaving.current = false;
    uncover.current = cover();
    const made = make();
    let failed = false;
    let stop = () => {};
    (async () => {
      // the book's print takes longest: it is under way while the rest arrives
      const printing = loadPress().then(({ startPress }) => {
        const press = startPress();
        stop = press.stop;
        if (gone || failed) stop();
        return press;
      });
      try {
        const [{ createStage }, { gsap }, scene, press] = await Promise.all([
          loadStage(),
          loadMotion(),
          loadScene(),
          printing,
          // the name and the signs are on screen before the building starts
          breathe(),
        ]);
        if (gone) return;
        // in pieces, so a tap is answered between them
        const built = (stage = createStage(box, still));
        await breathe();
        const pages = await scene.takePages(press, built);
        if (gone) return;
        const all = (ctx = gsap.context(() => {
          // how much of Math is Gold or better decides how many constellations are joined up
          const math = tally(mathAtStart.current.flatMap((d) => d.skills));
          hero = scene.build(built, {
            box,
            press,
            pages,
            mathShare:
              math.slice(STRONG_LEVEL).reduce((a, b) => a + b, 0) / math.reduce((a, b) => a + b, 0),
          });
        }));
        built.start();
        const stands = hero!;
        live.current = { hero: stands, stage: built, run: (fn) => all.add(fn) };
        setReady("scene");
        const side = insideNow.current;
        if (side !== null) all.add(() => stands.fill(side));
      } catch {
        // its code or its pictures did not arrive, or a browser that cannot draw WebGL, or only without a graphics
        // card (heroes/stage.ts): choosing opens the subject at once (choose() with no scene)
        if (gone) return;
        failed = true;
        stop();
        drop();
        setReady("still");
      }
    })().finally(made);
    return () => {
      gone = true;
      made();
      stop();
      uncover.current();
      drop();
      setReady(null);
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

  /** The subject's skills, over its half; null goes back to the two halves. */
  const enter = (side: Side | null) => {
    if (leaving.current) return;
    if (side !== null) buzz(10);
    else signs.current[inside ?? 0]?.focus({ preventScroll: true });
    setInside(side);
    const now = live.current;
    now?.run(() => now.hero.fill(side));
  };

  useTabHome("library", () => inside !== null && enter(null));

  const openNext = (side: Side, set: NextSet) => {
    const domain = DOMAINS[SECTIONS[side]].find((d) => d.skills.some((s) => s.name === set.name));
    const skill = domain?.skills.find((s) => s.name === set.name);
    if (domain && skill) open(SECTIONS[side], skill, domain.name);
  };
  const open = (section: Section, skill: Skill, domain: string) =>
    onSkill(section, { ...skill, domain });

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
    <>
      <div
        className={styles.hero}
        data-leaving={leavingNow || undefined}
        data-ready={ready ?? undefined}
        data-inside={inside ?? undefined}
        {...seam.handlers}
      >
        <div
          className={firstSky.sky}
          data-inside={inside ?? undefined}
          data-covered={ready === "scene" || undefined}
          data-gone={leavingNow || undefined}
          aria-hidden="true"
        >
          {ready === "still" && <SharpStill half={null} />}
          {ready === "still" && inside !== null && <SharpStill key={inside} half={inside} />}
        </div>
        <div ref={host} className={styles.canvas} aria-hidden="true" />
        <h1 className={styles.heading} aria-hidden={inside !== null || undefined}>
          Library
        </h1>
        <div className={styles.picks} inert={inside !== null}>
          {SECTIONS.map((section, i) => {
            const side = i as Side;
            const counts = tally(DOMAINS[section].flatMap((d) => d.skills));
            const total = counts.reduce((a, b) => a + b, 0);
            return (
              <div
                key={section}
                className={styles.half}
                data-side={side}
                onPointerEnter={(e) => e.pointerType === "mouse" && hover(side)}
                onPointerLeave={(e) => e.pointerType === "mouse" && hover(null)}
              >
                <button
                  type="button"
                  className={styles.pick}
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={(e) => {
                    // a drag, or a two-finger touch, that ended on the button is not a press
                    if (e.detail > 0 && seam.spentPress()) return;
                    choose(side);
                  }}
                />
                <div className={styles.plaque}>
                  <div className={styles.words}>
                    <h2 className={styles.name}>{section}</h2>
                    <p className={styles.meta}>
                      <b>{counts[TOP]}</b> of {total} <span>Platinum</span>
                    </p>
                    {/* where its skills stand, cut by level, the best first */}
                    <span className={styles.band} aria-hidden="true">
                      {TOP_DOWN.map((level) => (
                        <i key={level} data-level={level} style={{ flexGrow: counts[level] }} />
                      ))}
                    </span>
                  </div>
                  <NextUp
                    next={next[section]}
                    onStart={(from) => start(next[section], from)}
                    onOpen={() => openNext(side, next[section])}
                  />
                  <div className={styles.ways}>
                    <button
                      ref={(el) => {
                        signs.current[i] = el;
                      }}
                      type="button"
                      className={kit.quiet}
                      aria-label={`${section} skills`}
                      onClick={() => enter(side)}
                    >
                      Skills
                    </button>
                    <button
                      type="button"
                      className={kit.quiet}
                      aria-label={`Full library, ${section}`}
                      onClick={() => choose(side)}
                    >
                      Full library
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {inside !== null && (
          <LibrarySkills
            section={SECTIONS[inside]}
            domains={DOMAINS[SECTIONS[inside]]}
            next={next[SECTIONS[inside]]}
            still={still}
            onStart={start}
            onSkill={(skill, domain) => open(SECTIONS[inside], skill, domain)}
            onWhole={() => choose(inside)}
            onBack={() => enter(null)}
          />
        )}
      </div>
      {/* outside the scene: a finger in the quiz must not drag the seam */}
      {layer}
    </>
  );
}
