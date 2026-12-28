import type { LessonChecks } from "./types";

const { PI } = Math;

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    (72 * PI) / 180,
    Math.hypot(7, 24), // the tangent meets the radius at a right angle
    { text: "sin(30)" }, // pi/6 radians is 30 degrees, and the calculator reads degrees
    (30 / 360) * PI * (24 / 2) ** 2, // the radius is 12
    // Q is at 5pi/6; one more full turn ends at the same place
    Math.atan2(1 / 2, -Math.sqrt(3) / 2) + 2 * PI,
  ],
  tries: [
    [(5 * 180) / 9 + 40, (2 * 180) / 5 + 30],
    // the angle in radians is the arc over the radius
    [((5 * PI) / 10) * (180 / PI), ((2 * PI) / 6) * (180 / PI)],
    [Math.sin((11 * PI) / 3), Math.sin((23 * PI) / 6)],
  ],
};

export default checks;
