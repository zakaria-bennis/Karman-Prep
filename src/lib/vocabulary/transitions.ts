// The transitions a student studies (src/data/vocabulary/transitions.ts) and their types, as the founder set
// them on 2026-12-22: continuing in five types, contrast in one, cause and effect in two.
import { TRANSITIONS } from "@/data/vocabulary/transitions";

export const TRANSITION_TYPES = {
  addition: { group: "Continuing", label: "Addition" },
  similar: { group: "Continuing", label: "Similarity" },
  example: { group: "Continuing", label: "Example" },
  clarify: { group: "Continuing", label: "Clarification" },
  sequence: { group: "Continuing", label: "Sequence" },
  contrast: { group: "Contrast", label: null },
  result: { group: "Cause and effect", label: "Result" },
  method: { group: "Cause and effect", label: "Method" },
} as const;
export type TransitionType = keyof typeof TRANSITION_TYPES;

export interface Transition {
  text: string;
  type: TransitionType;
  meaning: string;
  example: string;
}

const isType = (t: string | undefined): t is TransitionType =>
  !!t && Object.hasOwn(TRANSITION_TYPES, t);

/** Every transition, most frequent first. */
export const transitions: readonly Transition[] = TRANSITIONS.map((line) => {
  const [text, type, meaning, example] = line.split("|");
  if (!text || !isType(type) || !meaning || !example)
    throw new Error(`Bad transition line: ${line}`);
  return { text, type, meaning, example };
});
