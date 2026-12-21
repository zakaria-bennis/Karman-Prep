// Every word of the guided start (StartGuide.tsx).
import { PRO_PLAN, PRO_TRIAL } from "@/lib/marketing/offer";
import type { StartStep } from "./startStore";

export const START_WORDS = {
  title: "Start here",
  say: "Two questions, about two minutes. You'll see how Karman works.",
  later: "Later",
  chip: "Getting started",
  allDone: "You're set up.",
  close: "Close",
  steps: [
    { key: "first", name: "Answer your first two questions", much: "2 minutes", go: "Start" },
    { key: "exam", name: "Take your free full-length exam", much: "About 2 hours", go: "Open" },
    {
      key: "trial",
      name: `Try ${PRO_PLAN.name} free for ${PRO_TRIAL.days} days`,
      much: "$0 today",
      go: "See it",
    },
  ] satisfies { key: StartStep; name: string; much: string; go: string }[],
} as const;
