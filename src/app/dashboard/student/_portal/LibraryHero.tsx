"use client";

// The Library's first screen: one country cut in two, Reading and Writing at sunset on one half and Math at night
// on the other (founder, 2026-11-15; its land redrawn 2026-12-23). There are three ways in, by how much the student
// wants to choose (founder, 2026-12-23):
//   Start            begins the set their study plan asks for in that subject, or one on a weak skill
//   Skill cards      opens the subject's skill cards by domain, over that half of the scene (cards/SkillCards.tsx)
//   Full library     opens the subject's whole library, and so does the scene itself
// The scene is heroes/splitSky.ts, moved by GSAP; the choices are real buttons laid over it, so they work with a
// keyboard and a screen reader. A wide stage (desktop) sets the halves side by side; a tall one (phone) stacks them.
// Reduced motion holds the scene still and skips the exit.
import { useEffect, useRef, useState } from "react";
import type { Hero, Side, Stage } from "./heroes/stage";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./hero.module.css";
import { SECTIONS, tally, type Section } from "./Library";
import { usePortalData, useSkills } from "./portalData";
import type { RealWork } from "@/lib/portal/homework";
import { nextSet, type NextSet } from "@/lib/skills/next-set";
import { SKILLS72 } from "@/lib/skills/ids72";
import { knowOf } from "./knowOf";
import { useLibraryHome } from "./libraryHome";
import { SkillCards } from "./cards/SkillCards";
import { NextUp } from "./LibrarySign";
import { CIRCLES } from "./play/demo-questions";
import { usePlay } from "./play/usePlay";
import type { OpenSkill } from "./SkillPage";
import type { Skill } from "./skills72";
import { buzz } from "./buzz";
import { useSeamDrag } from "./seamDrag";
import { useStill } from "@/lib/painting/useStill";
import { cover } from "@/lib/flight/hold";

/** The design page's study plan: one set, in Math. */
const SAMPLE = [
  {
    id: "sample",
    from: 0,
    state: "todo",
    task: { type: "set", skillId: SKILLS72.find((s) => s.name === "Circle theorems")?.id },
  },
] as unknown as RealWork[];

export default function LibraryHero({
  onPick,
  onSkill,
  onReady,
}: {
  onPick: (section: Section) => void;
  onSkill: (section: Section, skill: OpenSkill) => void;
  /** Once the sky is drawn and has faded in: the page that was held under it may go (ShellPage.tsx). */
  onReady?: () => void;
}) {
  const still = useStill();
  const DOMAINS = useSkills();
  const data = usePortalData();
  const { layer, play } = usePlay();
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
  /* the subject whose skill cards are open over its half */
  const [inside, setInside] = useState<Side | null>(null);
  const signs = useRef<(HTMLButtonElement | null)[]>([]);
  const resting = useRef(0);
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
      let hero!: Hero;
      let ctx: gsap.Context;
      try {
        stage = createStage(box, still);
        ctx = gsap.context(() => {
          // how much of Math is Gold decides how many constellations are joined up
          const math = tally(mathAtStart.current.flatMap((d) => d.skills));
          hero = scene.build(stage, {
            box,
            mathShare: math[3] / math.reduce((a, b) => a + b, 0),
          });
        });
      } catch {
        // a browser that cannot draw WebGL keeps the plain sky: the heading and the two choices
        // still show, and choosing opens the subject at once (choose() with no scene)
        setPlain(true);
        setReady(true);
        return;
      }
      stage.start();
      live.current = { hero, stage, run: (fn) => ctx.add(fn) };
      uncover.current = cover();
      setReady(true);
      undo = () => {
        uncover.current();
        live.current = null;
        ctx.revert();
        hero.dispose();
        stage.dispose();
      };
    })();
    return () => {
      gone = true;
      window.clearTimeout(resting.current);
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
    window.clearTimeout(resting.current);
    now.stage.rest(false);
    setLeavingNow(true);
    // the sky is about to open onto the Library's own landscape: it draws again
    uncover.current();
    buzz(14);
    now.run(() => now.hero.choose(side, () => onPick(SECTIONS[side])));
  };

  /** The subject's skill cards, over its half; null goes back to the two halves. */
  const enter = (side: Side | null) => {
    if (leaving.current) return;
    if (side !== null) buzz(10);
    else signs.current[inside ?? 0]?.focus({ preventScroll: true });
    setInside(side);
    const now = live.current;
    if (!now) return;
    window.clearTimeout(resting.current);
    now.stage.rest(false);
    now.run(() => now.hero.fill(side));
    // once that half has filled the screen it holds still, so the cards have the whole of the graphics to themselves
    if (side !== null) resting.current = window.setTimeout(() => now.stage.rest(true), 1100);
  };

  useLibraryHome(() => inside !== null && enter(null));

  const next = SECTIONS.map((section) =>
    nextSet(
      section,
      data
        ? { ...knowOf(data), work: data.homework?.work }
        : {
            work: SAMPLE,
            levels: Object.fromEntries(
              DOMAINS[section].flatMap((d) => d.skills).map((s) => [s.name, s.level])
            ),
          }
    )
  );
  const start = (skill: { name: string }, from: Element) => {
    const id = SKILLS72.find((s) => s.name === skill.name)?.id;
    if (!data || !id) return play({ kind: "demo", title: skill.name, questions: CIRCLES }, from);
    // the plan's own set keeps how hard the plan wants it
    const aim = next.find((n) => n.skillId === id)?.aim;
    play({ kind: "set", skillId: id, skill: skill.name, ...(aim ? { aim } : {}) }, from);
  };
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
        data-ready={ready || undefined}
        data-plain={plain || undefined}
        data-inside={inside ?? undefined}
        {...seam.handlers}
      >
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
                      <b>{counts[3]}</b> of {total} <span>Gold</span>
                    </p>
                    <span className={styles.band}>
                      <i style={{ width: `${(counts[3] / total) * 100}%` }} />
                    </span>
                  </div>
                  <NextUp
                    next={next[i]}
                    onStart={(from) => start(next[i], from)}
                    onOpen={() => openNext(side, next[i])}
                  />
                  <div className={styles.ways}>
                    <button
                      ref={(el) => {
                        signs.current[i] = el;
                      }}
                      type="button"
                      className={kit.quiet}
                      aria-label={`${section} skill cards`}
                      onClick={() => enter(side)}
                    >
                      Skill cards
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
          <SkillCards
            key={inside}
            section={SECTIONS[inside]}
            domains={DOMAINS[SECTIONS[inside]]}
            next={next[inside]}
            still={still}
            onStart={start}
            onSkill={(skill, domain) => open(SECTIONS[inside], skill, domain)}
            onSection={(to) => enter(SECTIONS.indexOf(to) as Side)}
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
