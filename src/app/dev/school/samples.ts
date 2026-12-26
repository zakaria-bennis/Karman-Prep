// Made-up classes for /dev/school: every name, number and question is invented.
import type { AssignKit } from "@/app/school/_portal/assignKit";
import { DOMAINS72 } from "@/lib/school/skills72";
import { SKILLS72 } from "@/lib/skills/ids72";

export interface Lesson {
  skillId: string;
  name: string;
  /** Students who keep missing the skill: at least 4 tries in two weeks, under half of them right. */
  miss: number;
  /** The mistake many of them share, or null when their answers do not show one. */
  same: { count: number; says: string } | null;
  question: {
    asks: string;
    /** `picked` only when the class had this question in its homework. */
    choices: { text: string; right?: boolean; picked?: number }[];
  };
}
export interface Person {
  name: string;
  why: string;
  /** Quiet students get a nudge; a slipping one is looked at first. */
  quiet: boolean;
}
export interface Work {
  title: string;
  math: boolean;
  due: string;
  done: number;
}
export interface Week {
  size: number;
  lesson: Lesson | null;
  /** Nobody has practiced yet. */
  fresh?: boolean;
  people: Person[];
  /** Quiet students in one row, when there are too many to name. */
  quiet?: number;
  work: Work[];
}

const idOf = (name: string) => SKILLS72.find((k) => k.name === name)!.id;

const JACKET: Lesson = {
  skillId: idOf("Percentages"),
  name: "Percentages",
  miss: 14,
  same: {
    count: 11,
    says: "took the 25% cut from the old price, not from the raised price",
  },
  question: {
    asks: "A jacket costs $80. A store raises the price by 25% and then lowers the raised price by 25%. What is the final price of the jacket?",
    choices: [
      { text: "$75", picked: 6, right: true },
      { text: "$80", picked: 11 },
      { text: "$85", picked: 1 },
      { text: "$100", picked: 2 },
    ],
  },
};
const LIGHTHOUSE: Lesson = {
  skillId: idOf("Boundaries: sentences"),
  name: "Boundaries: sentences",
  miss: 10,
  same: null,
  question: {
    asks: "The lighthouse at Cape Morrow was built in ______ still guides ships today.",
    choices: [
      { text: "1871, it" },
      { text: "1871. It", right: true },
      { text: "1871 it" },
      { text: "1871 and, it" },
    ],
  },
};

const DUE: Work = { title: "Linear functions", math: true, due: "Due today", done: 17 };
const LATER: Work = { title: "Transitions: contrast", math: false, due: "Due Tuesday", done: 6 };
const jonah = { name: "Jonah Feld", why: "No practice since December 2", quiet: true };
const victor = { name: "Victor Alonso", why: "No practice since December 1", quiet: true };
const quinn = { name: "Quinn Delaney", why: "Slipping: 70% to 40% right", quiet: false };
const uma = { name: "Uma Krishnan", why: "Slipping: 80% to 50% right", quiet: false };

export const WEEKS = {
  /** One skill that many miss, with the same mistake. */
  shared: { size: 24, lesson: JACKET, people: [quinn, victor, jonah], work: [DUE, LATER] },
  /** One skill that many miss, each in their own way; more quiet students than can be named. */
  spread: { size: 24, lesson: LIGHTHOUSE, people: [uma], quiet: 6, work: [DUE, LATER] },
  /** The usual week: no skill is missed by enough of the class. */
  scattered: { size: 24, lesson: null, people: [uma, jonah], work: [DUE, LATER] },
  small: {
    size: 6,
    lesson: { ...LIGHTHOUSE, miss: 3 },
    people: [jonah],
    work: [{ ...DUE, done: 4 }],
  },
  fresh: { size: 24, lesson: null, fresh: true, people: [], work: [] },
} satisfies Record<string, Week>;
export type WeekName = keyof typeof WEEKS;

const CLASS = [
  "Jonah Feld", "Quinn Delaney", "Uma Krishnan", "Victor Alonso", "Amara Osei", "Ben Carlisle",
  "Camila Duarte", "Devon Hughes", "Elif Aydin", "Finn O'Rourke", "Gabriela Santos", "Hiro Tanaka",
  "Imani Baptiste", "Keisha Monroe", "Leo Marchetti", "Mina Rahimi", "Noah Lindqvist", "Olivia Park",
  "Pavel Novak", "Rosa Jimenez", "Samir Haddad", "Tessa Wolfe", "Willa Frost", "Xavier Reed",
]; // prettier-ignore

export const kitOf = ({ size, lesson }: Week): AssignKit => ({
  today: "2026-12-11",
  domains: DOMAINS72.map((d) => ({
    id: d.id,
    label: d.label,
    math: d.section === "Math",
    skills: d.skills,
  })),
  examNote: null,
  classes: [
    {
      id: "p2",
      name: "Period 2",
      students: CLASS.slice(0, size).map((name, i) => ({
        seatId: `seat-${i}`,
        name,
        levels: "1".repeat(72),
      })),
      suggestions: lesson
        ? [
            {
              skillId: lesson.skillId,
              name: lesson.name,
              why: `${lesson.miss} of ${size} miss this`,
            },
          ]
        : [],
    },
  ],
});
