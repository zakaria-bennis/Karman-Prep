"use client";

// How to claim it, step by step (founder, 2026-12-27: "almost in an infographic-style animation"; 2026-12-28: people
// in place of the fox, one calm pace on every plan, quiet backgrounds). The Cohort, Private and Pro each have their
// own steps, and each step its own picture of the student, a parent or the tutor doing it.
//   On a computer and an iPad one large picture stands beside the steps. It starts by itself as soon as it is in view and goes
// through the steps once, every step as long as the others; the pointer or a press on a step shows that one and plays it
// again. On a phone every step has its own picture, played as it comes into view. Scrolled away from and back to, it
// plays again. With less motion the pictures are drawn finished.
// Styles: guarantee-walk.css.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useStill } from "@/lib/painting/useStill";
import { PlanSwitch, useChoice, type Plan } from "./choice";
import { Scene, type SceneName, type SceneWords } from "./scenes";

export interface Step {
  title: string;
  text: string;
  scene: SceneName;
}
export interface WalkWords {
  title: string;
  tabs: { label: string; names: readonly string[] };
  steps: Record<Plan, Step[]>;
  notes: Record<Plan, string>;
  scene: Omit<SceneWords, "end">;
  /** The new score each plan's made-up student gets: exactly what the plan guarantees from the start. */
  ends: Record<Plan, number>;
}

/** How long each step has its turn: its picture plays in under three seconds, and the rest is for reading. */
const TURN_MS = 3400;
/** How much of a picture is on the screen when it starts. */
const IN_VIEW = 0.4;
/** Where every step has a picture of its own (guarantee-walk.css). */
const STACKED = "(max-width: 640px)";

export function ClaimWalk({ words: w }: { words: WalkWords }) {
  const { plan } = useChoice();
  return (
    <>
      <div className="gw-top">
        <h2 id="claim-h">{w.title}</h2>
        <PlanSwitch {...w.tabs} />
      </div>
      <Walk
        key={plan}
        plan={plan}
        steps={w.steps[plan]}
        scene={{ ...w.scene, end: w.ends[plan] }}
      />
      <p className="gq-note">{w.notes[plan]}</p>
    </>
  );
}

function Walk({ plan, steps, scene }: { plan: Plan; steps: Step[]; scene: SceneWords }) {
  const still = useStill();
  const box = useRef<HTMLOListElement>(null);
  /** The step on now, and how often each picture has been played. */
  const [here, setHere] = useState(-1);
  const [plays, setPlays] = useState<number[]>(() => steps.map(() => 0));
  /** It goes on by itself until someone chooses a step. */
  const [alone, setAlone] = useState(true);
  /** It is on the screen; away from it, no step has its turn. */
  const [seen, setSeen] = useState(false);
  const now = useRef(-1);

  const go = useCallback((to: number, again = false) => {
    if (now.current === to && !again) return;
    now.current = to;
    setHere(to);
    setPlays((was) => was.map((n, i) => (i === to ? n + 1 : n)));
  }, []);

  // a picture plays once it is in view, and again after it has been off the screen: on a computer the one picture goes
  // from the first step, or stays with the step somebody chose; on a phone each plays its own
  const chosen = useRef(false);
  useEffect(() => {
    const list = box.current;
    if (!list) return;
    const stacked = window.matchMedia(STACKED).matches;
    const pictures = [...list.querySelectorAll(".gw-pic")].slice(0, stacked ? undefined : 1);
    const playing = new Set<number>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = pictures.indexOf(e.target);
          if (!e.isIntersecting) {
            playing.delete(i);
            if (!stacked) setSeen(false);
          } else if (e.intersectionRatio >= IN_VIEW - 0.01 && !playing.has(i)) {
            playing.add(i);
            go(chosen.current ? now.current : i, true);
            setSeen(true);
          }
        }
      },
      { threshold: [0, IN_VIEW] }
    );
    pictures.forEach((p) => watch.observe(p));
    if (stacked) setAlone(false);
    return () => watch.disconnect();
  }, [go]);

  // once through, then it stays with the last step
  useEffect(() => {
    if (!alone || !seen || still || here < 0 || here >= steps.length - 1) return;
    const t = window.setTimeout(() => go(here + 1), TURN_MS);
    return () => window.clearTimeout(t);
  }, [alone, seen, still, here, steps, go]);

  const call = (i: number) => {
    setAlone(false);
    chosen.current = !window.matchMedia(STACKED).matches;
    go(i);
  };
  // the pointer must move and then rest on a step: crossing the list plays nothing, and neither does a still
  // pointer that the page scrolls a step under
  const resting = useRef<number>(undefined);
  const leave = () => window.clearTimeout(resting.current);
  useEffect(() => leave, []);
  return (
    <ol
      className="gw"
      ref={box}
      style={{ "--n": steps.length } as CSSProperties}
      data-still={still || undefined}
    >
      {steps.map((s, i) => (
        <li
          key={s.title}
          className="gw-card"
          data-here={i === here || undefined}
          data-on={plays[i]! > 0 || undefined}
        >
          <div className="gw-pic" aria-hidden="true">
            <Scene
              key={plays[i]}
              name={s.scene}
              words={scene}
              pro={plan === "pro"}
              counted={plan === "group"}
            />
          </div>
          <div
            className="gw-say"
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse" || (!e.movementX && !e.movementY)) return;
              leave();
              resting.current = window.setTimeout(call, 140, i);
            }}
            onPointerLeave={leave}
          >
            <h3>
              <button
                type="button"
                aria-current={i === here ? "step" : undefined}
                onClick={() => call(i)}
              >
                {s.title}
              </button>
            </h3>
            <p>{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
