// The transitions a student studies (src/data/vocabulary/transitions.ts), in three classes and their
// subclasses. The founder chose every name (2026-12-23); explanations, lessons and videos use the same ones.
import { TRANSITIONS } from "@/data/vocabulary/transitions";

export const TRANSITION_TYPES = {
  addition: { group: "Continuing", label: "Addition" },
  similar: { group: "Continuing", label: "Similarity" },
  narrow: { group: "Continuing", label: "Scope narrowing" },
  broaden: { group: "Continuing", label: "Scope broadening" },
  restate: { group: "Continuing", label: "Restatement" },
  emphasis: { group: "Continuing", label: "Emphasis" },
  summary: { group: "Continuing", label: "Summary" },
  chronological: { group: "Continuing", label: "Chronological" },
  frequency: { group: "Continuing", label: "Frequency" },
  place: { group: "Continuing", label: "Place" },
  judgment: { group: "Continuing", label: "Judgment" },
  general: { group: "Contrast", label: "General" },
  comparison: { group: "Contrast", label: "Comparison" },
  despite: { group: "Contrast", label: "Despite" },
  concession: { group: "Contrast", label: "Concession" },
  replacement: { group: "Contrast", label: "Replacement" },
  correction: { group: "Contrast", label: "Correction" },
  result: { group: "Cause and effect", label: "Result" },
  purpose: { group: "Cause and effect", label: "Purpose" },
  method: { group: "Cause and effect", label: "Method" },
} as const;
export type TransitionType = keyof typeof TRANSITION_TYPES;

export interface Transition {
  text: string;
  type: TransitionType;
  example: string;
}

const isType = (t: string | undefined): t is TransitionType =>
  !!t && Object.hasOwn(TRANSITION_TYPES, t);

/** Every transition, most frequent first. */
export const transitions: readonly Transition[] = TRANSITIONS.map((line) => {
  const [text, type, example] = line.split("|");
  if (!text || !isType(type) || !example) throw new Error(`Bad transition line: ${line}`);
  return { text, type, example };
});
