"use client";
/*
 * The class on the 72 skills, as the students' own Library colors them: a square for each skill, at the
 * level most of the class is at (classLevel.ts), a line of them for each Domain. A Domain opens in
 * place to its skills, the weakest first, each with how many are still learning it and one press to
 * assign it.
 */
import { AnimatePresence, motion } from "framer-motion";
import { Fragment, useState, type CSSProperties } from "react";
import { CardMark } from "@/app/dashboard/student/_portal/cards/CardMark";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { LEVELS } from "@/components/portal-kit/levels";
import type { DomainRow } from "@/lib/school/insights";
import { AssignButton } from "./AssignRoom";
import { Chevron } from "./bits";
import { classLevel } from "./classLevel";
import { useCalm } from "./useCalm";
import m from "./skills.module.css";

/** Where a piece stands when the two sides are side by side: a Domain's skills open under its row,
 *  the whole width of the panel. In one column the pieces follow each other as they are written. */
const at = (order: number) => ({ "--at": order }) as CSSProperties;

export default function Skills({
  rows,
  classId,
  students,
}: {
  rows: DomainRow[];
  classId: string;
  students: number;
}) {
  const still = useCalm();
  const [open, setOpen] = useState<string | null>(null);
  // the squares come in one after another, along the lines
  const starts = new Map(
    rows.map((d, i) => [d.id, rows.slice(0, i).reduce((n, x) => n + x.skills.length, 0)])
  );
  return (
    <>
      <div className={m.all}>
        {["Reading and Writing", "Math"].map((section, side) => (
          <Fragment key={section}>
            <h3 style={at(side)}>{section}</h3>
            {rows
              .filter((d) => d.section === section)
              .map((d, row) => {
                const on = open === d.id;
                return (
                  <Fragment key={d.id}>
                    <button
                      type="button"
                      className={m.domain}
                      style={at((row + 1) * 10 + side)}
                      aria-expanded={on}
                      onClick={() => setOpen(on ? null : d.id)}
                    >
                      <span className={m.name}>{d.label}</span>
                      <span className={m.squares} aria-hidden="true">
                        {d.skills.map((k, i) => (
                          <i
                            key={k.id}
                            data-level={classLevel(k.counts)}
                            title={k.name}
                            style={{ animationDelay: `${(starts.get(d.id)! + i) * 5}ms` }}
                          />
                        ))}
                      </span>
                      <Chevron down />
                    </button>
                    <AnimatePresence initial={false}>
                      {on && (
                        <motion.ul
                          className={m.list}
                          aria-label={d.label}
                          style={at((row + 1) * 10 + 5)}
                          initial={still ? false : { height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={still ? undefined : { height: 0, opacity: 0 }}
                          transition={still ? STILL : OPEN}
                        >
                          {[...d.skills]
                            .sort((x, y) => x.mean - y.mean)
                            .map((k) => {
                              const below = k.counts[0] + k.counts[1];
                              return (
                                <li key={k.id}>
                                  <CardMark level={classLevel(k.counts)} size={28} label />
                                  <span>
                                    <b>{k.name}</b>
                                    <small>
                                      {below === 0
                                        ? "Everyone has it"
                                        : below === students
                                          ? "Everyone is still learning it"
                                          : `${below} of ${students} still learning it`}
                                    </small>
                                  </span>
                                  {below > 0 && (
                                    <AssignButton
                                      tone="quiet"
                                      label="Assign"
                                      hears={`Assign ${k.name}`}
                                      start={{ classId, skillId: k.id }}
                                    />
                                  )}
                                </li>
                              );
                            })}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </Fragment>
                );
              })}
          </Fragment>
        ))}
      </div>
      <p className={m.key}>
        {[1, 2, 3, 4].map((level) => (
          <span key={level}>
            <i data-level={level} />
            {LEVELS[level]}
          </span>
        ))}
      </p>
    </>
  );
}
