"use client";
/*
 * Students as rows, whoever needs the teacher first: a name, why they are here, and their own days or
 * tries drawn beside it. A row opens in place to the whole of that student (StudentOpen), one at a time.
 */
import { AnimatePresence, motion } from "framer-motion";
import { Fragment, useEffect, useRef, useState } from "react";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import type { Need } from "@/lib/school/insights";
import { Chevron, Days, Tries, Who, needWord } from "./bits";
import { QUIET } from "./btn";
import { StudentOpen, type StudentCard } from "./StudentOpen";
import { Tray } from "./Tray";
import { useCalm } from "./useCalm";
import p from "./people.module.css";
import s from "./school.module.css";

const NEEDS: Need[] = ["stuck", "idle", "new", "steady"];

export default function People({
  people,
  letters,
  openFirst = null,
  first = 12,
}: {
  people: StudentCard[];
  letters: readonly string[];
  /** The seat a link opens (?student=). */
  openFirst?: string | null;
  /** How many are shown before the rest are asked for. */
  first?: number;
}) {
  const still = useCalm();
  const [open, setOpen] = useState<string | null>(
    people.some((x) => x.seatId === openFirst) ? openFirst : null
  );
  const [group, setGroup] = useState<Need | "all">("all");
  const [whole, setWhole] = useState(
    () => people.findIndex((x) => x.seatId === openFirst) >= first
  );
  const list = useRef<HTMLUListElement>(null);
  // a link to one student brings their row into view
  useEffect(() => {
    if (openFirst)
      list.current
        ?.querySelector(`[data-seat="${openFirst}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [openFirst]);
  // closed, the address forgets the student, so a reload does not open them again
  const toggle = (seat: string) => {
    setOpen(open === seat ? null : seat);
    const url = new URL(window.location.href);
    if (!url.searchParams.has("student")) return;
    url.searchParams.delete("student");
    window.history.replaceState(window.history.state, "", url);
  };

  const groups = NEEDS.map((n) => ({
    id: n,
    label: needWord(n),
    count: people.filter((x) => x.need === n).length,
  })).filter((g) => g.count > 0);
  // a group that empties while it is shown (the last quiet student practiced) falls back to all
  const at = groups.some((g) => g.id === group) ? group : "all";
  const shown = at === "all" ? people : people.filter((x) => x.need === at);
  const rows = whole ? shown : shown.slice(0, first);
  return (
    <>
      {groups.length > 1 && (
        <Tray
          label="Students shown"
          id="people-group"
          options={[{ id: "all", label: "All" } as { id: Need | "all"; label: string }, ...groups]}
          value={at}
          onChange={(g) => {
            setGroup(g);
            setOpen(null);
          }}
        />
      )}
      <ul className={p.list} ref={list}>
        {rows.map((x, i) => {
          const on = open === x.seatId;
          // each group under its name, when all of them are shown
          const starts = at === "all" && rows[i - 1]?.need !== x.need;
          return (
            <Fragment key={x.seatId}>
              {starts && <li className={p.group}>{needWord(x.need)}</li>}
              <li
                data-seat={x.seatId}
                data-need={x.need}
                data-open={on || undefined}
                className={p.one}
              >
                <button
                  type="button"
                  className={p.row}
                  aria-expanded={on}
                  onClick={() => toggle(x.seatId)}
                >
                  <Who name={x.name} />
                  <span className={s.rowText}>
                    <b>{x.name}</b>
                    <small className={s.line}>{x.line}</small>
                  </span>
                  <span className={p.shows}>
                    {x.stuck ? <Tries tries={x.stuck.tries} /> : <Days byDay={x.week.byDay} />}
                  </span>
                  <Chevron down />
                </button>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div
                      className={p.more}
                      initial={still ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={still ? undefined : { height: 0, opacity: 0 }}
                      transition={still ? STILL : OPEN}
                    >
                      <StudentOpen x={x} letters={letters} onGone={() => setOpen(null)} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            </Fragment>
          );
        })}
      </ul>
      {shown.length > first && !whole && (
        <div className={s.center}>
          <button type="button" className={QUIET} onClick={() => setWhole(true)}>
            All {shown.length}
          </button>
        </div>
      )}
    </>
  );
}
