"use client";
/*
 * The class on the SAT, by its eight Domains: one bar each (the kit's), how far the class is toward
 * Proficient across that Domain's skills. Choosing a Domain opens its skills as the kit's level
 * squares, each at the level most of the class is at (classLevel.ts), with the Domain's lowest skill
 * ready to assign. Any other skill is assigned from the page's Assign button.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { pct } from "@/components/portal-kit/format";
import { Meter } from "@/components/portal-kit/kit";
import { LEVELS, LevelSquares } from "@/components/portal-kit/levels";
import type { DomainRow } from "@/lib/school/insights";
import { AssignButton } from "./Buttons";
import type { AssignClass, DomainList } from "./AssignSheet";
import { classLevel } from "./classLevel";
import { useCalm } from "./useCalm";
import m from "./skillMap.module.css";
import s from "./school.module.css";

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
  return (
    <ul className={m.domains}>
      {rows.map((d) => {
        const v = strong(d);
        const open = domain === d.id;
        const low = open ? [...d.skills].sort((a, b) => a.mean - b.mean)[0] : undefined;
        return (
          <li key={d.id}>
            <button
              type="button"
              className={m.domain}
              aria-expanded={open}
              onClick={() => (tick(), setDomain(open ? null : d.id))}
            >
              <span className={m.name}>{d.label}</span>
              <Meter value={v} label={`${d.label}: ${pct(v)} of the way to Proficient`} />
              <span className={m.pct}>{pct(v)}</span>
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
                  <LevelSquares
                    skills={d.skills.map((k) => ({ name: k.name, level: classLevel(k.counts) }))}
                  />
                  {low && (
                    <div className={m.detail}>
                      <div className={s.rowText}>
                        <b>{low.name}</b>
                        <small>
                          Lowest here:{" "}
                          {([3, 2, 1, 0] as const)
                            .filter((l) => low.counts[l] > 0)
                            .map((l) => `${low.counts[l]} ${LEVELS[l]}`)
                            .join(", ")}
                        </small>
                      </div>
                      {assign && students > 0 && (
                        <AssignButton
                          {...assign}
                          preset={{ skillId: low.id, name: low.name }}
                          label="Assign it"
                          tone="ghost"
                        />
                      )}
                    </div>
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
