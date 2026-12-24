// What the three test Libraries share: the student's skills in order, the next set of each subject, and a
// made-up question to land on.
import { setMinutes } from "@/lib/study-plan/minutes";
import { skill72ByName } from "./ids";
import { CIRCLES } from "../play/demo-questions";
import type { LocalQuestion } from "../play/LocalPlay";
import type { Domain, Section, Skill } from "../skills72";

/** The made-up student's next set in each subject. */
export const NEXT: Record<Section, string> = {
  "Reading and Writing": "Supporting details",
  Math: "Center and spread of data",
};
/** The subject with more points to gain. */
export const LEAD: Section = "Math";

export const minutesOf = (name: string) => setMinutes(skill72ByName(name));
export const lineOf = (name: string) => `8 questions, about ${minutesOf(name)} min`;

/** The skill to do next in a domain: the student's next set when it is here, then the lowest level begun. */
export function nextIn(domain: Domain, section: Section): Skill {
  return (
    domain.skills.find((s) => s.name === NEXT[section]) ??
    [1, 0, 2, 3].flatMap((l) => domain.skills.filter((s) => s.level === l))[0]
  );
}
export const proficient = (d: Domain) => d.skills.filter((s) => s.level === 3).length;

const FIRST: Record<string, LocalQuestion> = {
  "Center and spread of data": {
    text: "A runner's times for five laps, in seconds, are 62, 64, 64, 66, and 94. If the 94-second lap is removed, which of these changes the most?",
    choices: ["The mean", "The median", "The mode", "The number of laps under 65"],
    right: 0,
    why: "The mean falls from 70 to 64. The median and the mode both stay at 64.",
  },
  "Data representations": {
    text: "A bar graph shows books read by four students: 6, 9, 4, and 11. How many more books did the top two students read than the bottom two?",
    choices: ["5", "7", "10", "20"],
    right: 2,
    why: "The top two read 11 + 9 = 20 and the bottom two read 6 + 4 = 10, so 10 more.",
  },
  "Right triangles": {
    text: "The legs of a right triangle are 9 and 12. How long is the hypotenuse?",
    choices: ["13", "15", "18", "21"],
    right: 1,
    why: "9² + 12² = 81 + 144 = 225, and the square root of 225 is 15.",
  },
  "Area and perimeter": {
    text: "A rectangle is 3 times as long as it is wide. Its perimeter is 56. What is its area?",
    choices: ["49", "98", "147", "196"],
    right: 2,
    why: "The width w gives 2(3w + w) = 56, so w = 7. The area is 7 × 21 = 147.",
  },
  "Number of solutions to a linear equation": {
    text: "For what value of k does the equation 4(x + 3) = 4x + k have infinitely many solutions?",
    choices: ["3", "4", "7", "12"],
    right: 3,
    why: "The left side is 4x + 12, so both sides are the same for every x only when k = 12.",
  },
  "Radicals and rational exponents": {
    text: "Which expression is equal to 16 raised to the power of 3/4?",
    choices: ["6", "8", "12", "64"],
    right: 1,
    why: "The fourth root of 16 is 2, and 2 cubed is 8.",
  },
  "Supporting details": {
    text: "The old lighthouse was painted white in 1908. A storm stripped the paint in 1931, and the keeper repainted it red so that ships could tell it from the snow. According to the text, why did the keeper choose red?",
    choices: [
      "White paint cost more in 1931.",
      "Ships could see it against the snow.",
      "It was the lighthouse's first color.",
      "The storm had damaged the walls.",
    ],
    right: 1,
    why: "The text says the keeper repainted it red so that ships could tell it from the snow.",
  },
  "Transitions: addition": {
    text: "The garden feeds forty families a week. ______ it gives students a place to study insects and soil. Which choice completes the text with the most logical transition?",
    choices: ["However,", "In addition,", "For example,", "As a result,"],
    right: 1,
    why: "The second sentence adds another benefit, so the text needs an addition transition.",
  },
  "Boundaries: sentences": {
    text: "The museum opened in ______ its first exhibit drew three thousand visitors. Which choice completes the text so that it conforms to the conventions of Standard English?",
    choices: ["1952, ", "1952; ", "1952 ", "1952 so,"],
    right: 1,
    why: "Both halves can stand alone as sentences, so a semicolon joins them.",
  },
};
export const questionsFor = (name: string): LocalQuestion[] =>
  FIRST[name] ? [FIRST[name], ...CIRCLES.slice(0, 7)] : CIRCLES;
