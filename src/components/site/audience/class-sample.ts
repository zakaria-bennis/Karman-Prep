// The made-up class on the Schools page. The groups and the line over them come from the school portal's own
// rules (lib/school/glance.ts), so the page says what a teacher's class page would. Worked out on the server;
// the screen gets only the words (ClassView.tsx). Nobody here is a real student.
import {
  groupsOf,
  said,
  STRENGTH,
  type Area,
  type By,
  type Glance,
  type GlanceStudent,
  type Group,
  type Strength,
} from "@/lib/school/glance";

export interface View {
  id: By;
  label: string;
  head: string;
  line: string;
  groups: Group[];
}

/** Name, predicted score now and its change (null before two exams), exams, days of the last 7, homework. */
const CLASS: [string, [number, number] | null, number, number, boolean][] = [
  ["Aaliyah Grant", [1210, 80], 3, 5, true],
  ["Ben Okafor", [1130, 60], 2, 4, true],
  ["Clara Jensen", [1290, 50], 3, 6, true],
  ["Diego Fuentes", [1080, 90], 3, 4, true],
  ["Emma Castillo", [1170, 40], 2, 3, false],
  ["Farid Nouri", [1240, 70], 3, 5, true],
  ["Grace Whitman", [1150, 30], 2, 2, true],
  ["Henry Zhou", [1330, 10], 3, 4, true],
  ["Isla Romero", [1060, 0], 2, 1, false],
  ["Jamal Pierce", [1190, 20], 2, 2, true],
  ["Kira Novak", [1100, -30], 2, 1, false],
  ["Liam Dorsey", [1020, -40], 2, 0, false],
  ["Mei Tran", null, 1, 3, true],
  ["Noah Abrams", null, 1, 0, false],
];
const STUDENTS: GlanceStudent[] = CLASS.map(([name, score, taken, days, homework]) => ({
  seatId: name,
  name,
  score: score && { now: score[0], change: score[1] },
  taken,
  days,
  homework: [homework],
}));
const scored = STUDENTS.flatMap((s) => (s.score ? [s.score] : []));
const mean = (of: (s: { now: number; change: number }) => number) =>
  Math.round(scored.reduce((sum, s) => sum + of(s), 0) / scored.length / 10) * 10;

const AREAS: [string, number, Strength][] = [
  ["Information and Ideas", 72, "strong"],
  ["Craft and Structure", 68, "strong"],
  ["Expression of Ideas", 55, "coming"],
  ["Standard English Conventions", 47, "coming"],
  ["Algebra", 66, "strong"],
  ["Advanced Math", 31, "weak"],
  ["Problem-Solving and Data Analysis", 52, "coming"],
  ["Geometry and Trigonometry", 28, "weak"],
];

const GLANCE: Glance = {
  students: STUDENTS,
  average: { now: mean((s) => s.now), change: mean((s) => s.change) },
  areas: AREAS.map(
    ([name, share, strength]): Area => ({ id: name, name, share, strength, skills: [] })
  ),
  work: [{ id: "sample", title: "Linear functions", due: "due tomorrow" }],
};

const ASKED: [By, string][] = [
  ["score", "Score"],
  ["practice", "Practice"],
  ["homework", "Homework"],
  ["skills", "Skills"],
];

export const CLASS_VIEWS: View[] = ASKED.map(([id, label]) => {
  const { head, line } = said(GLANCE, id);
  const count = (s: Strength) => AREAS.filter((a) => a[2] === s).length;
  return {
    id,
    label,
    head,
    // an area opens its skills in the portal and not here, so here the line says what is weak
    line: id === "skills" ? `${STRENGTH.weak} in ${count("weak")} of ${AREAS.length}.` : line,
    groups: groupsOf(GLANCE, id),
  };
});
