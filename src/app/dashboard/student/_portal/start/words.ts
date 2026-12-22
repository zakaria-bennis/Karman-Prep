// Every word of the guided start (StartGuide.tsx).
import { PRO_PLAN, PRO_TRIAL } from "@/lib/marketing/offer";
import type { StartStep } from "./startStore";

export const START_WORDS = {
  title: "Start here",
  say: "Start by finding your score. It takes about 30 minutes.",
  later: "Later",
  chip: "Getting started",
  allDone: "You're set up.",
  close: "Close",
  steps: [
    { key: "first", name: "Find your estimated SAT score", much: "About 30 minutes", go: "Start" },
    { key: "exam", name: "Take your free full-length exam", much: "About 2 hours", go: "Open" },
    {
      key: "trial",
      name: `Try ${PRO_PLAN.name} free for ${PRO_TRIAL.days} days`,
      much: "$0 today",
      go: "See it",
    },
  ] satisfies { key: StartStep; name: string; much: string; go: string }[],
} as const;
