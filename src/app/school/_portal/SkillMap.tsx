"use client";
/*
 * The class on the SAT, by its eight Domains: one smooth bar each, how much of the class is at
 * Understanding or Proficient across that Domain's skills. Choosing a Domain opens its skills as
 * squares in the student portal's level colors; choosing a skill says where the class stands on it
 * and offers to assign it.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import { tick } from "@/app/dashboard/student/_portal/sound";
import type { DomainRow } from "@/lib/school/insights";
import { AssignButton } from "./Buttons";
import type { AssignClass, DomainList } from "./AssignSheet";
import { useCalm } from "./useCalm";
import m from "./map.module.css";
import s from "./school.module.css";

const stepOf = (mean: number) => Math.round(mean * 2);

/** How far the class is toward Proficient across a Domain's skills, 0 to 1 (Learning counts a
 *  third, Understanding two thirds), the same reading as the student's own ring. */
function strong(d: DomainRow): number {
  return d.skills.length ? d.skills.reduce((a, k) => a + k.mean, 0) / (d.skills.length * 3) : 0;
}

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
  const still = useCalm();
  const [domain, setDomain] = useState<string | null>(null);
  const [skill, setSkill] = useState<string | null>(null);
  return (
    <ul className={m.bars}>
      {rows.map((d, i) => {
        const v = strong(d);
        const open = domain === d.id;
        const cell = open ? d.skills.find((k) => k.id === skill) : undefined;
        return (
          <li key={d.id} className={m.domainRow} data-section={i < 4 ? "rw" : "math"}>
            <button
              type="button"
              className={m.domainBtn}
              aria-expanded={open}
              onClick={() => (tick(), setDomain(open ? null : d.id), setSkill(null))}
            >
              <span className={m.domainName}>{d.label}</span>
              <span className={m.track} aria-hidden="true">
                <i
                  style={{
                    width: `${Math.max(v ? 3 : 0, v * 100)}%`,
                    animationDelay: `${i * 50}ms`,
                  }}
                />
              </span>
              <span className={m.pct}>{Math.round(v * 100)}%</span>
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  className={m.open}
                  initial={still ? false : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={still ? undefined : { height: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 38 }}
                >
                  <div className={m.cells}>
                    {d.skills.map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        className={m.cell}
                        data-step={stepOf(k.mean)}
                        aria-pressed={skill === k.id}
                        aria-label={`${k.name}: ${k.counts[3]} Proficient, ${k.counts[2]} Understanding, ${k.counts[1]} Learning, ${k.counts[0]} not started`}
                        title={k.name}
                        onClick={() => (tick(), setSkill(skill === k.id ? null : k.id))}
                      />
                    ))}
                  </div>
                  {cell ? (
                    <div className={m.detail}>
                      <div className={s.rowText}>
                        <b>{cell.name}</b>
                        <small>
                          {([3, 2, 1, 0] as const)
                            .filter((l) => cell.counts[l] > 0)
                            .map((l) => `${cell.counts[l]} ${LEVELS[l]}`)
                            .join(", ")}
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
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
