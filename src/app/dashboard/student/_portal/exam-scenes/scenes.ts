// Every full-length exam has a scene of its own on Today's exam card (founder, 2026-12-25). A finished scene is
// one more line in this list: its day half and its night half, each loaded only when the card shows it.
import type { OpenScene } from "./stage";

type Half = () => Promise<{ open: OpenScene }>;
export interface ExamSceneEntry {
  /** Its folder in public/exam-scenes, with a still for a device without a graphics card. */
  id: string;
  day: Half;
  night: Half;
}

export const SCENES: readonly ExamSceneEntry[] = [
  {
    id: "northern-lights",
    day: () => import("./northern-lights/day"),
    night: () => import("./northern-lights/night"),
  },
];

/** How many numbered exams there are; the placement exam comes before the first of them. */
const EXAMS = 20;

/** The scene of an exam, by the number a student sees. Until there are as many scenes as exams they take turns in
 *  the order the exams are taken, so the same one never comes twice in a row. */
export function sceneOf<T>(exam: number, scenes: readonly T[]): T {
  const place = exam >= 1 && exam <= EXAMS ? Math.trunc(exam) : 0;
  return scenes[(place - 1 + scenes.length) % scenes.length];
}

/** The scene the card shows now, or null for the beach that stands until enough scenes are approved: with fewer
 *  than two, the same one would come twice in a row. */
export const sceneShown = (exam: number): ExamSceneEntry | null =>
  SCENES.length > 1 ? sceneOf(exam, SCENES) : null;

/** How near exam day is, from the days left: 0 a week or more before it, 1 on the day. */
export const nearness = (daysLeft: number): number =>
  Math.min(1, Math.max(0, 1 - Math.max(0, Math.floor(daysLeft)) / 7));
