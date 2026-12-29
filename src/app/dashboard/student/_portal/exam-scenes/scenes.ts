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
  {
    id: "firefly-meadow",
    day: () => import("./firefly-meadow/day"),
    night: () => import("./firefly-meadow/night"),
  },
  {
    id: "koi",
    day: () => import("./koi/day"),
    night: () => import("./koi/night"),
  },
  {
    id: "bloom",
    day: () => import("./bloom/day"),
    night: () => import("./bloom/night"),
  },
  {
    id: "balloons",
    day: () => import("./balloons/day"),
    night: () => import("./balloons/night"),
  },
  {
    id: "color-in-water",
    day: () => import("./color-in-water/day"),
    night: () => import("./color-in-water/night"),
  },
  {
    id: "butterfly",
    day: () => import("./butterfly/day"),
    night: () => import("./butterfly/night"),
  },
  {
    id: "saturn",
    day: () => import("./saturn/day"),
    night: () => import("./saturn/night"),
  },
  {
    id: "dandelion",
    day: () => import("./dandelion/day"),
    night: () => import("./dandelion/night"),
  },
  {
    id: "frost",
    day: () => import("./frost/day"),
    night: () => import("./frost/night"),
  },
  {
    id: "jellyfish",
    day: () => import("./jellyfish/day"),
    night: () => import("./jellyfish/night"),
  },
  {
    id: "peacock",
    day: () => import("./peacock/day"),
    night: () => import("./peacock/night"),
  },
  {
    id: "starlings",
    day: () => import("./starlings/day"),
    night: () => import("./starlings/night"),
  },
  {
    id: "geode",
    day: () => import("./geode/day"),
    night: () => import("./geode/night"),
  },
  {
    id: "silk",
    day: () => import("./silk/day"),
    night: () => import("./silk/night"),
  },
  {
    id: "hummingbird",
    day: () => import("./hummingbird/day"),
    night: () => import("./hummingbird/night"),
  },
  {
    id: "sand",
    day: () => import("./sand/day"),
    night: () => import("./sand/night"),
  },
  {
    id: "prism",
    day: () => import("./prism/day"),
    night: () => import("./prism/night"),
  },
  {
    id: "moon",
    day: () => import("./moon/day"),
    night: () => import("./moon/night"),
  },
  {
    id: "glassblower",
    day: () => import("./glassblower/day"),
    night: () => import("./glassblower/night"),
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

/** How near exam day is, from the days left: 0 a week or more before it, 1 on the day. */
export const nearness = (daysLeft: number): number =>
  Math.min(1, Math.max(0, 1 - Math.max(0, Math.floor(daysLeft)) / 7));
