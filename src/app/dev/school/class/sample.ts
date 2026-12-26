// Made-up classes for /dev/school/class: every name and number is invented.
import type { AssignKit } from "@/app/school/_portal/assignKit";
import { DOMAINS72 } from "@/lib/school/skills72";

/** The class started on this Monday; `week` counts from it. Today is in week 12. */
export const FIRST = new Date(2026, 8, 14);
export const WEEKS = 12;
export const HOMEWORK = "Linear functions";

export interface Student {
  id: string;
  name: string;
  exams: { week: number; score: number }[];
  /** The latest exam, once two are taken: the rule of the student's own Progress page. */
  now: number | null;
  /** Points since the first exam. */
  change: number | null;
  /** Days with practice, of the last seven. */
  days: number;
  questions: number;
  homework: boolean;
  /** 0 to 100 for each of the eight areas: the way to Proficient on its skills. */
  areas: number[];
}
export interface Skill {
  id: string;
  name: string;
  share: number;
}
export interface Area {
  id: string;
  name: string;
  math: boolean;
  share: number;
  skills: Skill[];
}
export interface ClassSample {
  name: string;
  students: Student[];
  areas: Area[];
  /** Average predicted score, to the ten, of the students who have one. */
  now: number | null;
  change: number | null;
  line: { week: number; score: number }[];
  /** Too little practice to call any skill weak. */
  early: boolean;
}

// name | exams as week:score | days practiced | questions | last homework done
const ROWS = `
Amara Osei|0:1210 5:1260 11:1340|6|84|1
Ben Carlisle|1:980 6:1030 11:1080|4|46|1
Camila Duarte|0:1120 5:1190 10:1250|5|71|1
Devon Hughes|1:890 6:900 11:900|2|18|0
Elif Aydin|0:1290 5:1340 11:1390|5|60|1
Finn O'Rourke|0:1050 6:1040 11:1060|3|30|1
Gabriela Santos|1:1000 5:1070 10:1130|6|92|1
Hiro Tanaka|0:1340 5:1380 11:1420|4|52|1
Imani Baptiste|1:1080 6:1120 11:1190|5|66|1
Jonah Feld|0:1060 6:1010|0|0|0
Keisha Monroe|0:940 5:1010 11:1090|7|105|1
Leo Marchetti|1:1150 6:1180 11:1220|3|34|1
Mina Rahimi|0:1180 5:1260 11:1310|5|58|1
Noah Lindqvist|0:1020 6:1060 11:1110|3|28|0
Olivia Park|1:1250 6:1300 11:1330|4|49|1
Pavel Novak|0:960 6:1000 11:1050|4|40|1
Quinn Delaney|1:1160 6:1190 11:1120|2|16|0
Rosa Jimenez|0:870 5:940 10:1010|6|88|1
Samir Haddad|5:1100|3|32|1
Tessa Wolfe|0:1230 6:1240 11:1240|1|8|1
Uma Krishnan|1:1090 6:1130 11:1170|3|26|1
Victor Alonso|1:1010 6:1050|0|0|0
Willa Frost||2|14|1
Xavier Reed|10:1040|4|38|1`;

const AREAS = [68, 57, 74, 42, 71, 38, 49, 24];
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const ten = (n: number) => Math.round(n / 10) * 10;
const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;
/** The same small spread on every load. */
const spread = (n: number) => ((n * 37) % 41) - 20;

const ALL: Student[] = ROWS.trim()
  .split("\n")
  .map((row, i) => {
    const [name, exams, days, questions, homework] = row.split("|");
    const taken = exams
      ? exams.split(" ").map((e) => {
          const [week, score] = e.split(":").map(Number);
          return { week, score };
        })
      : [];
    const scored = taken.length > 1;
    return {
      id: `s${i}`,
      name,
      exams: taken,
      now: scored ? taken[taken.length - 1].score : null,
      change: scored ? taken[taken.length - 1].score - taken[0].score : null,
      days: +days,
      questions: +questions,
      homework: homework === "1",
      areas: AREAS.map((a, k) => clamp(a + spread(i * 8 + k))),
    };
  });

/** A student's score in a week: their exam, or the way between two of them. */
function scoreAt(exams: Student["exams"], week: number): number {
  const next = exams.findIndex((e) => e.week >= week);
  if (next === 0) return exams[0].score;
  if (next < 0) return exams[exams.length - 1].score;
  const [a, b] = [exams[next - 1], exams[next]];
  return a.score + ((b.score - a.score) * (week - a.week)) / (b.week - a.week);
}

function classOf(name: string, students: Student[], share = 1): ClassSample {
  const scored = students.filter((x) => x.now !== null);
  // always the same students from the first week to the last, so a new one never moves the line
  const line = scored.length
    ? Array.from({ length: WEEKS + 1 }, (_, week) => ({
        week,
        score: mean(scored.map((x) => scoreAt(x.exams, week))),
      }))
    : [];
  const now = scored.length ? ten(mean(scored.map((x) => x.now!))) : null;
  return {
    name,
    students,
    line,
    now,
    change: now === null ? null : now - ten(line[0].score),
    early: share < 1,
    areas: DOMAINS72.map((d, k) => ({
      id: d.id,
      name: d.label,
      math: d.section === "Math",
      share: clamp(mean(students.map((x) => x.areas[k])) * share),
      skills: d.skills
        .map((s, i) => ({
          id: s.id,
          name: s.name,
          share: clamp((AREAS[k] + spread(i * 5 + k * 3)) * share),
        }))
        .sort((a, b) => a.share - b.share),
    })),
  };
}

export const CLASSES = {
  full: classOf("Period 2", ALL),
  six: classOf(
    "Period 6",
    [0, 6, 9, 13, 16, 18].map((i) => ALL[i])
  ),
  fresh: classOf(
    "Period 2",
    ALL.map((x, i) => ({
      ...x,
      exams: [],
      now: null,
      change: null,
      days: Math.min(x.days, i % 3 === 0 ? 1 : 3),
      questions: Math.round(x.questions / 4),
      areas: x.areas.map((a) => Math.round(a * 0.18)),
    })),
    0.18
  ),
} satisfies Record<string, ClassSample>;
export type ClassName = keyof typeof CLASSES;

/** Strong, coming along or weak: from the way to Proficient. */
export const strength = (share: number): 0 | 1 | 2 => (share >= 65 ? 2 : share >= 35 ? 1 : 0);
export const STRENGTH = ["Weak", "Coming along", "Strong"] as const;
export const EARLY = "Too early to say";
/** Under 30 points is the same score: two exams of one student differ that much by chance. */
export const moved = (change: number): 0 | 1 | 2 => (change >= 30 ? 2 : change <= -30 ? 0 : 1);
export const daysIn = (n: number) => (n === 0 ? "None" : n === 1 ? "1 day" : `${n} days`);

export const kitOf = (x: ClassSample): AssignKit => ({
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
      name: x.name,
      students: x.students.map((s) => ({ seatId: s.id, name: s.name, levels: "1".repeat(72) })),
      suggestions: [],
    },
  ],
});
