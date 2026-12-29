/*
 * Which sculpture stands for which study. Each is its own file, fetched as the visitor comes near. The founder agreed to
 * every one of them (December 2026). Tutoring's mother bird and feedback's carved horses are still to come;
 * until then those two studies are not in the museum. What each shows is told at the top of its file.
 */
import type { WorkKey } from "../plan";
import type { Exhibit, Stage } from "./stage";

type Make = (stage: Stage) => Promise<Exhibit>;

export const MAKERS: Record<WorkKey, () => Promise<{ default: Make }>> = {
  retrieval: () => import("./book"),
  mixed: () => import("./batter"),
  steps: () => import("./stairs"),
  spacing: () => import("./can"),
  review: () => import("./dragon"),
  ai: () => import("./spotter"),
};
