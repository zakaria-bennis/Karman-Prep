import type { LessonChecks } from "./types";

const { PI } = Math;

const checks: LessonChecks = {
  quiz: [
    (90 / 360) * PI * 4 ** 2,
    (36 / 360) * 2 * PI * (20 / 2),
    ((9 * PI) / (PI * 6 ** 2)) * 360,
    100 / 2,
    (30 / 360) * PI * ((24 * PI) / (2 * PI)) ** 2,
  ],
  tries: [
    [(60 / 360) * PI * 6 ** 2, (90 / 360) * PI * 4 ** 2],
    [((5 * PI) / (2 * PI * 10)) * 360, ((2 * PI) / (2 * PI * 6)) * 360],
  ],
};

export default checks;
