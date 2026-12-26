"use client";

// Something to drag, with its numbers following along. Letting go in the right place is the answer; there
// is no wrong one, only a nudge after a few tries.
import { useRef, useState } from "react";
import type { MoveStep } from "@/lib/lessons/steps";
import { feel } from "./kit";
import type { StepProps } from "./kit";
import { BarScene, DotsScene, RayScene, SliceScene } from "./OtherScenes";
import { PlaneScene } from "./PlaneScene";

/** Tries before the nudge. */
const PATIENCE = 3;

export function Move({ step, right, wrong }: StepProps<MoveStep>) {
  const [done, setDone] = useState(false);
  const tries = useRef(0);
  const { scene } = step;
  const onRest = (ok: boolean) => {
    if (done) return;
    if (ok) {
      feel(true);
      setDone(true);
      return right();
    }
    tries.current += 1;
    if (tries.current % PATIENCE === 0) wrong(step.no);
  };
  switch (scene.kind) {
    case "slice":
      return <SliceScene scene={scene} done={done} onRest={onRest} />;
    case "bar":
      return <BarScene scene={scene} done={done} onRest={onRest} />;
    case "dots":
      return <DotsScene scene={scene} done={done} onRest={onRest} />;
    case "ray":
      return <RayScene scene={scene} done={done} onRest={onRest} />;
    default:
      return <PlaneScene scene={scene} done={done} onRest={onRest} />;
  }
}
