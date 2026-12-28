"use client";

// How to claim it, as a walk through painted cards (founder, 2026-12-27: "almost in an infographic-style
// animation"). Karman goes from card to card and acts out each step from behind what is drawn there. There is only
// ever one of him: he ducks out of one card and looks out of the next.
//   On a computer one large picture stands beside the steps: he walks through them once when they come on screen, and
// the pointer or a press on a step calls him there and plays it again. On a phone every step has its own picture and
// he is in the one being read. With less motion the pictures are drawn finished and he only looks out.
// Styles: guarantee-walk.css.
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useStill } from "@/lib/painting/useStill";
import { useChoice } from "./choice";
import { STAGE, Scene, type SceneName, type SceneWords } from "./scenes";

const Karman = dynamic(() => import("@/components/portal/karman/Karman").then((m) => m.Karman), {
  ssr: false,
});

export interface Step {
  title: string;
  text: string;
  scene: SceneName;
}
export interface WalkWords {
  title: string;
  tabs: { label: string; taught: string; pro: string };
  taught: Step[];
  pro: Step[];
  notes: { taught: string; pro: string };
  scene: Omit<SceneWords, "end">;
  /** The new score each plan's made-up student gets: exactly what the plan guarantees from the start. */
  ends: { taught: number; pro: number };
}

/** How long he takes to duck out of sight, before he looks out of the next card. */
const DUCK = 220;

export function ClaimWalk({ words: w }: { words: WalkWords }) {
  const { plan, pick } = useChoice();
  const pro = plan === "pro";
  return (
    <>
      <div className="gw-top">
        <h2 id="claim-h">{w.title}</h2>
        <div className="gq-switch" role="group" aria-label={w.tabs.label}>
          <button type="button" aria-pressed={!pro} onClick={() => pro && pick("group")}>
            {w.tabs.taught}
          </button>
          <button type="button" aria-pressed={pro} onClick={() => pick("pro")}>
            {w.tabs.pro}
          </button>
        </div>
      </div>
      <Walk
        key={pro ? "pro" : "taught"}
        steps={pro ? w.pro : w.taught}
        scene={{ ...w.scene, end: pro ? w.ends.pro : w.ends.taught }}
      />
      <p className="gq-note">{pro ? w.notes.pro : w.notes.taught}</p>
    </>
  );
}

function Walk({ steps, scene }: { steps: Step[]; scene: SceneWords }) {
  const still = useStill();
  const box = useRef<HTMLOListElement>(null);
  /** The card he is in, whether he is looking out, and how often each scene has been played. */
  const [here, setHere] = useState(-1);
  const [out, setOut] = useState(false);
  const [plays, setPlays] = useState<number[]>(() => steps.map(() => 0));
  /** He walks on by himself until someone calls him. */
  const [alone, setAlone] = useState(true);
  const moving = useRef<number>(undefined);
  const now = useRef(-1);

  const go = useCallback((to: number) => {
    if (now.current === to) return;
    const first = now.current === -1;
    now.current = to;
    window.clearTimeout(moving.current);
    setOut(false);
    moving.current = window.setTimeout(
      () => {
        setHere(to);
        setOut(true);
        setPlays((was) => was.map((n, i) => (i === to ? n + 1 : n)));
      },
      first ? 0 : DUCK
    );
  }, []);
  useEffect(() => () => window.clearTimeout(moving.current), []);

  // the first card once the row is on screen; on a phone, whichever card crosses the middle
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

  // the walk: once through, then he stays with the last step
  useEffect(() => {
    if (!alone || still || here < 0 || here >= steps.length - 1 || !out) return;
    const t = window.setTimeout(() => go(here + 1), STAGE[steps[here]!.scene].lasts * 1000);
    return () => window.clearTimeout(t);
  }, [alone, still, here, out, steps, go]);

  const call = (i: number) => {
    setAlone(false);
    go(i);
  };
  // the pointer must rest on a step: crossing the list on the way somewhere else plays nothing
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
      {steps.map((s, i) => {
        const stage = STAGE[s.scene];
        return (
          <li
            key={s.title}
            className="gw-card"
            data-here={i === here || undefined}
            data-on={plays[i]! > 0 || undefined}
            onPointerEnter={(e) => {
              leave();
              if (e.pointerType === "mouse") resting.current = window.setTimeout(call, 140, i);
            }}
            onPointerLeave={leave}
          >
            <div
              className="gw-pic"
              style={{ "--x": `${stage.left}%`, "--foot": `${stage.foot}%` } as CSSProperties}
              aria-hidden="true"
            >
              <img
                src={`/site/guarantee/${s.scene}.webp`}
                alt=""
                loading="lazy"
                width={720}
                height={540}
              />
              {i === here && (
                <span className="gw-fox" data-out={out || undefined}>
                  <Karman feeling={stage.feeling} size={120} wait={0.55} />
                </span>
              )}
              <Scene key={plays[i]} name={s.scene} words={scene} />
            </div>
            <div className="gw-say">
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
        );
      })}
    </ol>
  );
}
