"use client";
// Test Library 1, the two halves: the split sky he already approved (LibraryHero.tsx), with the next set and
// its Start on each half. Opening a subject slides the seam away and its skills open there, in the same sky.
import { useEffect, useRef, useState } from "react";
import type { Hero, Side, Stage } from "../heroes/stage";
import kit from "@/components/portal-kit/kit.module.css";
import { useStill } from "@/lib/painting/useStill";
import { LevelGem } from "../LevelGem";
import { useSkills } from "../portalData";
import { SECTIONS, type Section } from "../skills72";
import { LEAD, NEXT, proficient } from "./data";
import { Chevron, Next, useCover } from "./parts";
import type { WayProps } from "./LibraryWay";
import s from "./ways.module.css";

export default function Halves({ start, open }: WayProps) {
  useCover();
  const still = useStill();
  const all = useSkills();
  const mathAtStart = useRef(all.Math);
  const host = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLDivElement>(null);
  const live = useRef<{ hero: Hero; stage: Stage; gsap: typeof import("gsap").gsap } | null>(null);
  const seam = useRef({ s: 0 });
  const [ready, setReady] = useState(false);
  const [side, setSide] = useState<Side | null>(null);
  const [folded, setFolded] = useState<string | null>(null);

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    let gone = false;
    let undo = () => {};
    (async () => {
      const [{ createStage }, { gsap }, scene] = await Promise.all([
        import("../heroes/stage"),
        import("gsap"),
        import("../heroes/splitSky"),
      ]);
      if (gone) return;
      const stage = createStage(box, still);
      let hero!: Hero;
      const ctx = gsap.context(() => {
        const math = mathAtStart.current.flatMap((d) => d.skills);
        hero = scene.build(stage, {
          mathShare: math.filter((q) => q.level === 3).length / math.length,
        });
      });
      stage.start();
      live.current = { hero, stage, gsap };
      setReady(true);
      undo = () => {
        live.current = null;
        ctx.revert();
        stage.dispose();
      };
    })();
    return () => {
      gone = true;
      undo();
    };
  }, [still]);

  // the book stands above the sign of its half; inside the subject, in the small room beside its name
  useEffect(() => {
    if (!ready || !sign.current || side !== null) return;
    live.current?.hero.room?.(64, sign.current.getBoundingClientRect().top - 12);
  }, [ready, side]);

  /** On a phone an opened domain slides up to the top, so its skills are clear of the menu. */
  const unfold = (name: string, row: HTMLElement) => {
    const wide = window.innerWidth > 959;
    const next = folded === name && !wide ? null : name;
    setFolded(next);
    const box = row.closest<HTMLElement>("[data-side]");
    if (!next || wide || !box) return;
    // where it will be once the domain now open above it has folded away
    const above = Array.from(box.querySelectorAll<HTMLElement>("section[data-open] > div"))
      .filter((d) => d.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)
      .reduce((n, d) => n + d.offsetHeight, 0);
    const to = Math.max(0, box.scrollTop + row.getBoundingClientRect().top - 16 - above);
    if (still || !live.current) window.setTimeout(() => (box.scrollTop = to), 400);
    else
      live.current.gsap.to(box, { scrollTop: to, duration: 0.55, delay: 0.12, ease: "power3.out" });
  };

  /** The seam slides all the way over (and stays), or comes home. */
  const slide = (to: Side | null) => {
    const now = live.current;
    setSide(to);
    // a phone opens with every domain folded, so all four are in reach; a computer shows one beside them
    setFolded(to === null || window.innerWidth < 960 ? null : find(NEXT[SECTIONS[to]]).name);
    if (!now) return;
    const { hero, stage, gsap } = now;
    const tall = stage.layout.portrait;
    const n = tall ? [0.26, -0.966] : [0.987, 0.159];
    const range = Math.abs(n[0]) * stage.layout.halfW + Math.abs(n[1]) * stage.layout.halfH;
    const goal = to === null ? 0 : (to === 0 ? 1 : -1) * range;
    gsap.to(seam.current, {
      s: goal,
      duration: still ? 0 : 0.8,
      ease: "power3.inOut",
      overwrite: true,
      onUpdate: () => void hero.drag?.({ x: n[0] * seam.current.s, y: n[1] * seam.current.s }),
      onComplete: () => void (to === null && hero.drag?.(null, true)),
    });
  };

  const section: Section | null = side === null ? null : SECTIONS[side];
  const find = (name: string) =>
    SECTIONS.flatMap((n) => all[n]).find((d) => d.skills.some((q) => q.name === name))!;
  const skill = (name: string) => find(name).skills.find((q) => q.name === name)!;
  return (
    <div
      className={s.world}
      data-ready={ready || undefined}
      data-halves
      data-open={side ?? undefined}
    >
      <div ref={host} className={s.canvas} aria-hidden="true" />
      <h1 className={s.title} aria-hidden={section ? true : undefined}>
        Library
      </h1>
      <div className={s.halves} inert={!!section}>
        {SECTIONS.map((n, i) => {
          const skills = all[n].flatMap((d) => d.skills);
          const done = skills.filter((q) => q.level === 3).length;
          return (
            <div key={n} className={s.half} data-side={i}>
              <button
                type="button"
                className={s.halfTap}
                aria-hidden="true"
                tabIndex={-1}
                onClick={() => slide(i as Side)}
              />
              <div ref={i === 0 ? sign : undefined} className={s.sign}>
                <button type="button" className={s.signName} onClick={() => slide(i as Side)}>
                  <b>
                    {n}
                    <Chevron />
                  </b>
                  <small>
                    <strong>{done}</strong> of {skills.length} skills Proficient
                  </small>
                  <span className={s.band}>
                    <i style={{ width: `${(done / skills.length) * 100}%` }} />
                  </span>
                </button>
                <Next
                  name={NEXT[n]}
                  bright={n === LEAD}
                  onStart={(from) => start(skill(NEXT[n]), from)}
                  onOpen={() => open(skill(NEXT[n]), find(NEXT[n]).name)}
                />
              </div>
            </div>
          );
        })}
      </div>
      {section && (
        <div className={s.inside} data-side={side}>
          <button type="button" className={s.back} onClick={() => slide(null)}>
            <Chevron />
            Library
          </button>
          <h2 className={s.insideTitle}>{section}</h2>
          <div className={s.insideNext}>
            <Next
              name={NEXT[section]}
              onStart={(from) => start(skill(NEXT[section]), from)}
              onOpen={() => open(skill(NEXT[section]), find(NEXT[section]).name)}
            />
          </div>
          {all[section].map((d) => (
            <section key={d.name} className={s.fold} data-open={folded === d.name || undefined}>
              <button
                type="button"
                className={s.foldName}
                aria-expanded={folded === d.name}
                onClick={(e) => unfold(d.name, e.currentTarget)}
              >
                <b>{d.name}</b>
                <small>
                  {proficient(d)} of {d.skills.length}
                </small>
                <Chevron />
              </button>
              <div className={s.foldBody} inert={folded !== d.name}>
                <ul>
                  {d.skills.map((q) => (
                    <li key={q.name}>
                      <LevelGem level={q.level} size={30} label />
                      <button type="button" className={s.rowName} onClick={() => open(q, d.name)}>
                        {q.name}
                      </button>
                      <button
                        type="button"
                        className={kit.quiet}
                        aria-label={`Start ${q.name}`}
                        onClick={(e) => start(q, e.currentTarget)}
                      >
                        Start
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
