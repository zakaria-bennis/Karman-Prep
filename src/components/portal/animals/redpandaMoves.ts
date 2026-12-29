// The red panda's own small movements, which its feelings are made of (redpandaActs.ts, redpandaAtWork.ts).
import type { RedPandaPose as Pose } from "./redpanda";

export const ears = (out: number, t = 8) => ({ earL: out, earR: out, turnL: t, turnR: t });
export const lids = (v: number) => ({ lidL: v, lidR: v });
export const brows = (up: number, worry = 0) => ({ browL: up, browR: up, worry });
/** Its brows hop, both at once. */
export const wag = (p: Pose, v: number) => {
  p.browL += v;
  p.browR += v;
};
