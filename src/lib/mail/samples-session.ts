/* The part of samples.ts about one session or class: an outside tutor's news, a tutor who wasn't there, and a class
 * the student missed. All made up. */
import { ownAdded, ownCanceled, ownMissed, ownMoved } from "./own-session";
import type { Row } from "./samples";
import { URL, at } from "./samples-tutor";
import { missedClass } from "./student";
import { tutorAbsent } from "./tutor-absent";

const TOLD = "tutor-portal/own-session-told.ts";
const RUN = "mail/runs/sessions.ts";

const FAMILY: Row[] = (["student", "parent"] as const).flatMap((to): Row[] => {
  const p = { to, student: "Maya", tutor: "Priya", session: at };
  const link = { joinUrl: URL, url: URL };
  const later = to === "parent" ? 3 : 0;
  return [
    [
      to,
      "Sessions",
      "own-added",
      "Their outside tutor adds sessions",
      RUN,
      ownAdded({ ...p, ...link, weeks: 8, last: "Tuesday, February 23" }),
    ],
    [
      to,
      "Sessions",
      "own-moved",
      "Their outside tutor moves a session",
      TOLD,
      ownMoved({ ...p, ...link, was: "Monday, January 4, 4:00 PM", later }),
    ],
    [
      to,
      "Sessions",
      "own-canceled",
      "Their outside tutor cancels sessions",
      RUN,
      ownCanceled({ ...p, later, url: URL }),
    ],
    [to, "Sessions", "own-missed", "Their outside tutor says they didn't come", RUN, ownMissed(p)],
    [
      to,
      "Sessions",
      "tutor-absent",
      "A Karman tutor doesn't come, by Zoom",
      RUN,
      tutorAbsent({ ...p, tutor: "Theo", url: URL }),
    ],
  ];
});

export const SESSION_ROWS: Row[] = [
  ...FAMILY,
  [
    "student",
    "Sessions",
    "missed-class",
    "They miss a class",
    RUN,
    missedClass({ first: "Maya", tutor: "Theo", day: "Tuesday, January 5", today: true, url: URL }),
  ],
];
