"use client";
// The class standing in groups: everyone is on the page by name, and how many stand in each group is
// seen before a number is read. Another question moves the same names into other groups.
import { motion } from "framer-motion";
import { useState, type CSSProperties } from "react";
import { outOf, signed } from "@/components/portal-kit/format";
import { Panel } from "@/components/portal-kit/kit";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { Tray } from "@/app/school/_portal/Tray";
import { useCalm } from "@/app/school/_portal/useCalm";
import type { LookProps } from "./ClassLook";
import { EARLY, HOMEWORK, daysIn, moved, strength, type ClassSample, type Student } from "./sample";
import g from "./groups.module.css";

type By = "score" | "practice" | "homework" | "skills";
interface Piece {
  id: string;
  name: string;
  says?: string;
  open: () => void;
}
interface Group {
  name: string;
  pieces: Piece[];
}
const BY: { id: By; label: string }[] = [
  { id: "score", label: "Score" },
  { id: "practice", label: "Practice" },
  { id: "homework", label: "Homework" },
  { id: "skills", label: "Skills" },
];

/** The answer in one line, over the picture of it. */
function said(of: ClassSample, by: By): [string, string] {
  const n = of.students.length;
  const scored = of.students.filter((x) => x.change !== null);
  const up = scored.filter((x) => moved(x.change!) === 2).length;
  const went = of.students.filter((x) => x.days > 0).length;
  const done = of.students.filter((x) => x.homework).length;
  const strong = of.areas.filter((a) => strength(a.share) === 2).length;
  if (by === "score")
    return of.now === null
      ? ["No scores yet", "A predicted score takes 2 exams."]
      : [
          `${outOf(up, scored.length)} students moved up`,
          `Average predicted score ${of.now}, ${signed(of.change!)} since September.`,
        ];
  if (by === "practice") return [`${outOf(went, n)} students practiced`, "In the last 7 days."];
  if (by === "homework")
    return [`${outOf(done, n)} students did the homework`, `${HOMEWORK}, due today.`];
  if (of.early) return ["Skills are just starting", "Press an area to see its skills."];
  return [`Strong in ${outOf(strong, of.areas.length)} areas`, "Press an area to see its skills."];
}

export default function Groups({ of, openStudent, openArea }: LookProps) {
  const still = useCalm();
  const [by, setBy] = useState<By>(of.now === null ? "practice" : "score");
  const [head, line] = said(of, by);
  const cut = (
    names: string[],
    where: (x: Student) => number,
    says: (x: Student) => string | undefined,
    rank: (x: Student) => number
  ): Group[] =>
    names.map((name, i) => ({
      name,
      pieces: of.students
        .filter((x) => where(x) === i)
        .sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name))
        .map((x) => ({ id: x.id, name: x.name, says: says(x), open: () => openStudent(x) })),
    }));
  const groups = {
    score: () =>
      cut(
        ["Moved up", "About the same", "Went down", "No score yet"],
        (x) => (x.change === null ? 3 : 2 - moved(x.change)),
        (x) => (x.change === null ? (x.exams.length ? "1 exam" : "No exam") : signed(x.change)),
        (x) => x.change ?? 0
      ),
    practice: () =>
      cut(
        ["4 days or more", "1 to 3 days", "Not this week"],
        (x) => (x.days >= 4 ? 0 : x.days ? 1 : 2),
        (x) => (x.days ? daysIn(x.days) : undefined),
        (x) => x.days
      ),
    homework: () =>
      cut(
        ["Done", "Not done"],
        (x) => Number(!x.homework),
        () => undefined,
        () => 0
      ),
    skills: (): Group[] =>
      of.early
        ? [
            {
              name: EARLY,
              pieces: of.areas.map((a) => ({ id: a.id, name: a.name, open: () => openArea(a) })),
            },
          ]
        : [2, 1, 0].map((level) => ({
            name: ["Weak", "Coming along", "Strong"][level],
            pieces: [...of.areas]
              .sort((a, b) => b.share - a.share)
              .filter((a) => strength(a.share) === level)
              .map((a) => ({ id: a.id, name: a.name, open: () => openArea(a) })),
          })),
  }[by]();
  const shown = groups.filter((x) => x.pieces.length > 0);
  // a big group stands in two or three columns, so its width says how many it holds
  const wide = (k: number) => Math.max(1, Math.ceil(k / 8));
  const columns = shown.reduce((k, x) => k + wide(x.pieces.length), 0);
  return (
    <Panel label={of.name} className={g.look}>
      <Tray label="Show" id="groups-by" options={BY} value={by} onChange={setBy} />
      <div className={g.said}>
        <h2>{head}</h2>
        <p>{line}</p>
      </div>
      <div className={g.groups} data-by={by} style={{ "--columns": columns } as CSSProperties}>
        {shown.map((x) => (
          <section
            key={x.name}
            style={
              {
                "--wide": wide(x.pieces.length),
                "--tall": Math.ceil(x.pieces.length / wide(x.pieces.length)),
              } as CSSProperties
            }
          >
            <h3>
              {x.name} <span>{x.pieces.length}</span>
            </h3>
            <ul>
              {x.pieces.map((q) => (
                <motion.li
                  key={q.id}
                  layoutId={by === "skills" ? undefined : `groups-${q.id}`}
                  transition={still ? STILL : SLIDE}
                >
                  <button type="button" onClick={q.open}>
                    <span>{q.name}</span>
                    {q.says && <b>{q.says}</b>}
                  </button>
                </motion.li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Panel>
  );
}
