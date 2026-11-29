"use client";
/*
 * The class's skill map: the 72 skills in their eight Domains, each a square shaded by where the class
 * stands on it, in the student portal's one green (light for Learning, dark for Proficient). Choosing a
 * square says how many students are at each level and offers to assign it.
 */
import { motion } from "framer-motion";
import { useState } from "react";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { useStill } from "@/lib/painting/useStill";
import type { DomainRow } from "@/lib/school/insights";
import { AssignButton } from "./Buttons";
import type { AssignClass, DomainList } from "./AssignSheet";
import m from "./map.module.css";
import s from "./school.module.css";

/** A class's mean level, 0 to 3, in half steps: 0 to 6. */
const stepOf = (mean: number) => Math.round(mean * 2);

export default function SkillMap({
  rows,
  students,
  assign,
}: {
  rows: DomainRow[];
  students: number;
  assign: {
    classes: AssignClass[];
    domains: DomainList[];
    picked: string[];
    examNote: string | null;
  } | null;
}) {
  const still = useStill();
  const [open, setOpen] = useState<string | null>(null);
  const cell = rows
    .flatMap((d) => d.skills.map((k) => ({ ...k, domain: d.label })))
    .find((k) => k.id === open);
  let i = 0;
  return (
    <div className={m.map}>
      {[rows.slice(0, 4), rows.slice(4)].map((half, h) => (
        <div key={h} className={m.half}>
          <h3>{h === 0 ? "Reading and Writing" : "Math"}</h3>
          {half.map((d) => (
            <div key={d.id} className={m.domain}>
              <span className={m.name}>{d.label}</span>
              <div className={m.cells}>
                {d.skills.map((k) => {
                  const n = i++;
                  return (
                    <motion.button
                      key={k.id}
                      type="button"
                      className={m.cell}
                      data-step={stepOf(k.mean)}
                      aria-pressed={open === k.id}
                      aria-label={`${k.name}: ${k.counts[3]} Proficient, ${k.counts[2]} Understanding, ${k.counts[1]} Learning, ${k.counts[0]} not started`}
                      title={k.name}
                      initial={still ? false : { opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={
                        still
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 500, damping: 26, delay: 0.1 + n * 0.006 }
                      }
                      onClick={() => (tick(), setOpen(open === k.id ? null : k.id))}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ))}
      <div className={m.foot} aria-live="polite">
        {cell ? (
          <div className={m.detail}>
            <div className={s.rowText}>
              <b>{cell.name}</b>
              <small>
                {students
                  ? ([3, 2, 1, 0] as const)
                      .filter((l) => cell.counts[l] > 0)
                      .map((l) => `${cell.counts[l]} ${LEVELS[l]}`)
                      .join(", ")
                  : "No students yet"}
              </small>
            </div>
            {assign && students > 0 && (
              <AssignButton
                {...assign}
                preset={{ skillId: cell.id, name: cell.name }}
                label="Assign it"
                tone="ghost"
              />
            )}
          </div>
        ) : (
          <p className={s.legend}>
            {LEVELS.map((l, n) => (
              <span key={l}>
                <i data-level={n} />
                {l}
              </span>
            ))}
          </p>
        )}
      </div>
    </div>
  );
}
