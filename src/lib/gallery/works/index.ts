/*
 * Which sculpture stands for which study. Each is its own file, fetched as the visitor comes near. The founder agreed to
 * every one of them (December 2026); what each shows is told at the top of its file.
 */
import type { WorkKey } from "../plan";
import type { Exhibit, Stage } from "./stage";

type Make = (stage: Stage) => Promise<Exhibit>;

export const MAKERS: Partial<Record<WorkKey, () => Promise<{ default: Make }>>> = {
  retrieval: () => import("./book"),
  mixed: () => import("./wizard"),
  steps: () => import("./stairs"),
  spacing: () => import("./can"),
  review: () => import("./dragon"),
  tutoring: () => import("./cranes"),
  ai: () => import("./spotter"),
  feedback: () => import("./ships"),
};
