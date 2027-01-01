// What a status may draw on once its student is another tutor's: nothing of the student's record, which is what it is
// today. The session's own time and transcript are read beside it (status-server.ts).
import type { StudentView } from "./types";

type Drawn = "first" | "plan" | "homework" | "student" | "exam" | "findings" | "last" | "next";

export const formerView = (first: string): Pick<StudentView, Drawn | "testDate"> => ({
  first,
  plan: [],
  homework: [],
  student: { days: 0, sittings: [] } as unknown as StudentView["student"],
  exam: null,
  findings: null,
  last: null,
  next: null,
  testDate: null,
});
