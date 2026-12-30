/* The Cohort class's part of samples.ts. All made up. */
import { classMoved, classOff } from "./class";
import type { Row } from "./samples";
import { URL, at } from "./samples-tutor";

const day = { className: "Cohort 1200 to 1400", session: at, url: URL };
const READERS = [
  ["student", "Sessions", { student: null, tutor: "Theo" }],
  ["parent", "Sessions", { student: "Maya", tutor: "Theo" }],
  ["tutor", "Karman tutors", { student: null, tutor: null }],
] as const;

export const CLASS_ROWS: Row[] = READERS.flatMap(([to, group, p]): Row[] => [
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
