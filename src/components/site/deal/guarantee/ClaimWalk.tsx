"use client";

// How to claim it, step by step (founder, 2026-12-27: "almost in an infographic-style animation"; 2026-12-28: people
// in place of the fox, one calm pace on every plan, quiet backgrounds). The Cohort, Private and Pro each have their
// own steps, and each step its own picture of the student, a parent or the tutor doing it.
//   On a computer one large picture stands beside the steps. It goes through them once when they come on screen, every
// step as long as the others, and the pointer or a press on a step shows that one and plays it again. On a phone every
// step has its own picture, played as it is read. With less motion the pictures are drawn finished.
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

/** How long each step has its turn: its picture plays in under four seconds, and the rest is for reading. */
const TURN_MS = 6500;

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
  const now = useRef(-1);

  const go = useCallback((to: number) => {
    if (now.current === to) return;
    now.current = to;
    setHere(to);
    setPlays((was) => was.map((n, i) => (i === to ? n + 1 : n)));
  }, []);

  // the first step once the row is on screen; on a phone, whichever step crosses the middle
  useEffect(() => {
    const list = box.current;
    if (!list) return;
    const stacked = window.matchMedia("(max-width: 900px)").matches;
    const cards = [...list.children];
    const watch = new IntersectionObserver(
      (seen) => {
        for (const e of seen)
          if (e.isIntersecting) {
            if (stacked) go(cards.indexOf(e.target));
            else {
              go(0);
              watch.disconnect();
            }
          }
      },
      stacked ? { rootMargin: "-38% 0px -46%" } : { threshold: 0.35 }
    );
    if (stacked) cards.forEach((c) => watch.observe(c));
    else watch.observe(list);
    if (stacked) setAlone(false);
    return () => watch.disconnect();
  }, [go]);

  // once through, then it stays with the last step
  useEffect(() => {
    if (!alone || still || here < 0 || here >= steps.length - 1) return;
    const t = window.setTimeout(() => go(here + 1), TURN_MS);
    return () => window.clearTimeout(t);
  }, [alone, still, here, steps, go]);

  const call = (i: number) => {
    setAlone(false);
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
