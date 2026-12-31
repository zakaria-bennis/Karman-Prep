/* The Cohort class's part of samples.ts. All made up. */
import { classGiven, classGone, classMoved, classOff, classPlaced, classTutor } from "./class";
import type { Row } from "./samples";
import { URL, at } from "./samples-tutor";

const day = { className: "Cohort 1200 to 1400", session: at, url: URL };
const READERS = [
  ["student", "Sessions", { student: null, tutor: "Theo" }],
  ["parent", "Sessions", { student: "Maya", tutor: "Theo" }],
  ["tutor", "Karman tutors", { student: null, tutor: null }],
] as const;

const DAYS: Row[] = READERS.flatMap(([to, group, p]): Row[] => [
  [
    to,
    group,
    "class-moved",
    "You move a class day",
    "classes/tell.ts",
    classMoved({ ...day, ...p, was: "Monday, January 4, 5:00 PM CST" }),
  ],
  [
    to,
    group,
    "class-off",
    "You call off a class day",
    "classes/tell.ts",
    classOff({ ...day, ...p, next: "Thursday, January 7" }),
  ],
]);

const news = { className: day.className, tutor: "Theo", url: URL };
const FAMILY: Row[] = (["student", "parent"] as const).flatMap((to): Row[] => {
  const student = to === "parent" ? "Maya" : null;
  return [
    [
      to,
      "Sessions",
      "class-placed",
      "You place them in a class",
      "classes/tell.ts",
      classPlaced({ ...news, student, first: "Maya", session: at, days: 18 }),
    ],
    [
      to,
      "Sessions",
      "class-tutor",
      "Their class has a new tutor",
      "classes/tell-tutor.ts",
      classTutor({ ...news, student }),
    ],
  ];
});

export const CLASS_ROWS: Row[] = [
  ...DAYS,
  ...FAMILY,
  [
    "tutor",
    "Karman tutors",
    "class-given",
    "You give them a class",
    "classes/tell-tutor.ts",
    classGiven({ className: day.className, students: 5, session: at, url: URL }),
  ],
  [
    "tutor",
    "Karman tutors",
    "class-gone",
    "Their class is closed",
    "classes/tell-tutor.ts",
    classGone({ className: day.className, closed: true, url: URL }),
  ],
];
