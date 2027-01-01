/* The schools' part of samples.ts. All made up. */
import type { Row } from "./samples";
import { URL } from "./samples-tutor";
import * as school from "./school";

const at = { school: "Lakeside High", from: "Principal Okafor" };

export const SCHOOL_ROWS: Row[] = [
  [
    "student",
    "Schools",
    "school-homework",
    "Their teacher sets homework",
    "mail/runs/school.ts",
    school.schoolHomework({
      teacher: "Dana Reyes",
      className: "Period 3 SAT Prep",
      due: "Thursday, January 14",
      tasks: [
        { name: "Linear equations in one variable", much: "", state: "todo" },
        { name: "Transitions", much: "Due Friday, January 15", state: "todo" },
      ],
      url: URL,
    }),
  ],
  [
    "student",
    "Schools",
    "school-ending",
    "A month and a week before their school's license ends",
    "mail/runs/school.ts",
    school.schoolEnding({ first: "Maya", day: "June 30", url: URL }),
  ],
  [
    "tutor",
    "Schools",
    "school-time-ends",
    "A month and a week before the school's license ends",
    "mail/runs/school.ts",
    school.schoolTimeEnds({
      school: at.school,
      day: "June 30",
      admin: true,
      url: `${URL}/school`,
    }),
  ],
  [
    "tutor",
    "Schools",
    "class-handed",
    "An administrator gives a teacher a class",
    "school/member-news.ts",
    school.classHanded({ from: at.from, className: "Period 3 SAT Prep", fresh: true, url: URL }),
  ],
  [
    "tutor",
    "Schools",
    "school-role",
    "An administrator changes a teacher's role",
    "school/member-news.ts",
    school.schoolRole({ ...at, admin: true, url: URL }),
  ],
  [
    "tutor",
    "Schools",
    "school-removed",
    "Someone is removed from a school",
    "school/member-news.ts",
    school.schoolRemoved(at),
  ],
];
