// The made-up session on the For tutors page (TutorSession.tsx): Sam, three skills Sam misses and one
// question for each, written for this page (none is from the question bank). The names of the skills
// and the words on why each is missed are the tutor portal's own (src/lib/tutor-portal/findings.ts).
export interface SampleSkill {
  skill: string;
  section: "math" | "rw";
  /** Why it is missed, and what to do about it, as the portal says it. */
  says: string;
  missed: number;
  of: number;
  question: string;
  choices: readonly string[];
  right: number;
  picked: number;
  /** What went wrong with the choice Sam picked. */
  why: string;
}

export const SESSION: readonly SampleSkill[] = [
  {
    skill: "Linear equations in one variable",
    section: "math",
    says: "Doesn't know it yet. Teach it from the start.",
    missed: 8,
    of: 11,
    question:
      "A gym charges $25 to join and $15 a month. After how many months has a member paid $130 in total?",
    choices: ["5", "7", "9", "15"],
    right: 1,
    picked: 2,
    why: "That divides all $130 by $15. The $25 to join comes off first.",
  },
  {
    skill: "Words in context: precise word",
    section: "rw",
    says: "Mostly guessing. Teach it from the start.",
    missed: 6,
    of: 10,
    question:
      "The report was anything but ______: at four hundred pages, it covered every complaint filed since 1998. Which word fits best?",
    choices: ["thorough", "concise", "critical", "accurate"],
    right: 1,
    picked: 0,
    why: "It was thorough. “Anything but” asks for the opposite.",
  },
  {
    skill: "Area and perimeter",
    section: "math",
    says: "Only misses the hard ones. Go straight to hard questions.",
    missed: 4,
    of: 12,
    question:
      "A garden is 3 times as long as it is wide. Its perimeter is 48 feet. What is its area, in square feet?",
    choices: ["48", "81", "108", "144"],
    right: 2,
    picked: 3,
    why: "That treats the garden as a square, 12 feet a side.",
  },
];
