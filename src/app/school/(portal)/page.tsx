/*
 * Today: a teacher's ten seconds, three questions and nothing else (founder, 2026-11-30: "very simple
 * ... look at it for 10 seconds and understand"). Who practiced this week (one ring), who needs me
 * (a handful of names, one nudge), and what to assign next (one suggestion, one button).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchoolContext } from "@/lib/school/access";
import type { RosterStudent } from "@/lib/school/roster";
import { NewClass, NudgeButton, QuickAssign } from "../_portal/Buttons";
import { BigRing } from "../_portal/BigRing";
import { Chevron, Empty, Head, Status } from "../_portal/bits";
import { inDays } from "../_portal/dates";
import { loadMine, suggestionFor } from "../_portal/load";
import s from "../_portal/school.module.css";

export const metadata: Metadata = { title: "Today" };

type Person = RosterStudent & { classId: string; className: string };

export default async function TodayPage() {
  const ctx = await requireSchoolContext();
  const now = new Date();
  const read = await loadMine(ctx, now);
  const views = read.classes;

  if (!views.length)
    return (
      <div className={s.page}>
        <Head title="Today" />
        <section className={`${s.glass} ${s.roomy}`}>
          <Empty art="classes" title="Make your first class" action={<NewClass />}>
            Each class gets a code. Students type it and they&apos;re in.
          </Empty>
        </section>
      </div>
    );

  const people = new Map<string, Person>();
  for (const v of views)
    for (const st of v.students)
      if (!people.has(st.userId))
        people.set(st.userId, { ...st, classId: v.cls.id, className: v.cls.name });
  const all = [...people.values()];

  if (!all.length)
    return (
      <div className={s.page}>
        <Head title="Today" />
        <section className={`${s.glass} ${s.roomy}`}>
          <Empty art="people" title="Fill your classes">
            Put the code on the board. Students type it.
          </Empty>
          <ul className={s.rows}>
            {views.map((v) => (
              <li key={v.cls.id}>
                <Link href={`/school/board/${v.cls.id}`} className={`${s.row} ${s.plain}`}>
                  <span className={s.rowText}>
                    <b>{v.cls.name}</b>
                  </span>
                  <span className={s.rowEnd}>
                    <span className={s.codeSmall}>{v.cls.joinCode}</span>
                    <Chevron />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );

  const went = all.filter((p) => p.week.answered > 0).length;
  // stuck first, then quiet; a handful at most
  const order = { stuck: 0, idle: 1, new: 2, steady: 3 } as const;
  const needs = all
    .filter((p) => p.need !== "steady")
    .sort((a, b) => order[a.need] - order[b.need]);
  const gap = now.getTime() - 20 * 3600_000;
  const many = views.length > 1;
  // one suggestion: the class with the clearest weak spot
  const picks = views
    .map((v) => ({ v, sg: suggestionFor(v, read, now) }))
    .filter((x) => x.sg && x.v.students.length)
    .sort((a, b) => b.sg!.below / b.v.students.length - a.sg!.below / a.v.students.length);
  const pick = picks[0];

  return (
    <div className={s.page}>
      <Head title="Today" />
      <div className={s.trio}>
        <section className={`${s.glass} ${s.module}`}>
          <h2>Practiced</h2>
          <BigRing value={went} of={all.length} label="this week" />
        </section>

        <section className={`${s.glass} ${s.module}`}>
          <h2>
            Needs you <span className={s.count}>{needs.length}</span>
          </h2>
          {needs.length ? (
            <>
              <ul className={s.rows}>
                {needs.slice(0, 5).map((p) => (
                  <li key={p.userId}>
                    <Link
                      href={`/school/classes/${p.classId}?student=${p.seatId}`}
                      className={`${s.row} ${s.plain}`}
                    >
                      <span className={s.rowText}>
                        <b>{p.name}</b>
                        <small>
                          {p.stuck
                            ? p.stuck.name
                            : p.need === "new"
                              ? "Not started"
                              : "No practice in 7 days"}
                        </small>
                      </span>
                      <Status need={p.need} />
                    </Link>
                  </li>
                ))}
              </ul>
              {needs.length > 5 && <p className={s.note}>And {needs.length - 5} more in Classes</p>}
              <div className={s.moduleFoot}>
                {views.map((v) => {
                  const ids = needs
                    .filter(
                      (p) => p.classId === v.cls.id && (!p.nudgedAt || Date.parse(p.nudgedAt) < gap)
                    )
                    .map((p) => p.seatId);
                  return ids.length ? (
                    <NudgeButton
                      key={v.cls.id}
                      classId={v.cls.id}
                      seatIds={ids}
                      label={
                        many
                          ? `Nudge ${v.cls.name}`
                          : ids.length === 1
                            ? "Nudge"
                            : `Nudge all ${ids.length}`
                      }
                    />
                  ) : null;
                })}
              </div>
            </>
          ) : (
            <Empty art="calm" title="All good">
              Everyone practiced this week.
            </Empty>
          )}
        </section>

        <section className={`${s.glass} ${s.module}`}>
          <h2>Assign next</h2>
          {pick ? (
            <>
              <div className={s.suggest}>
                <b>{pick.sg!.name}</b>
                <span>
                  {pick.sg!.below} of {pick.v.students.length} still learning it
                  {many ? `, ${pick.v.cls.name}` : ""}
                </span>
              </div>
              <div className={s.moduleFoot}>
                <QuickAssign
                  classId={pick.v.cls.id}
                  skillId={pick.sg!.skillId}
                  name={pick.sg!.name}
                  dueOn={inDays(7, now)}
                  label="Assign"
                />
              </div>
            </>
          ) : (
            <Empty art="homework" title="Nothing yet">
              A suggestion shows once students practice.
            </Empty>
          )}
        </section>
      </div>
    </div>
  );
}
