/*
 * Today: who needs me, and what is due (founder, 2026-11-30: "look at it for 10 seconds and
 * understand"). In the student's own Today layout: the week at a glance down the left with what to
 * assign next at its foot, whoever needs the teacher in the middle, and the homework that is out on the
 * right. A student opens where they stand; nothing here needs another page to be understood.
 */
import type { Metadata } from "next";
import { requireSchoolContext } from "@/lib/school/access";
import { weekDays } from "@/lib/school/insights";
import type { RosterStudent } from "@/lib/school/roster";
import { outOf } from "@/components/portal-kit/format";
import { DayBars, Empty, Panel, Ring } from "@/components/portal-kit/kit";
import { AssignButton, AssignRoom } from "../_portal/AssignRoom";
import { JoinCard } from "../_portal/ClassTools";
import { NewClass } from "../_portal/NewClass";
import { NudgeButton } from "../_portal/Nudge";
import People from "../_portal/People";
import { Pieces } from "../_portal/Pieces";
import { Way } from "../_portal/Way";
import { Head, shareTone } from "../_portal/bits";
import { letterOf, today } from "../_portal/dates";
import {
  assignKit,
  canNudge,
  cardsFor,
  joinLink,
  loadMine,
  pieceOf,
  suggestionsFor,
  why,
} from "../_portal/load";
import s from "../_portal/school.module.css";
import t from "../_portal/today.module.css";

export const metadata: Metadata = { title: "Today" };

/** Homework past its day stays on Today for a week while someone still owes it. */
const LATE_DAYS = 7;

export default async function TodayPage() {
  const ctx = await requireSchoolContext();
  const now = new Date();
  const read = await loadMine(ctx, now);
  const views = read.classes;

  if (!views.length)
    return (
      <div className={s.page}>
        <Head title="Today" />
        <Panel label="Classes" className={s.hollow}>
          <Empty title="Make your first class" action={<NewClass label="New class" />}>
            It gets a code. Students type it and they&apos;re in.
          </Empty>
        </Panel>
      </div>
    );

  // a student in two of the classes is one person
  const people = new Map<string, RosterStudent>();
  for (const v of views)
    for (const st of v.students) if (!people.has(st.userId)) people.set(st.userId, st);
  const all = [...people.values()];

  if (!all.length)
    return (
      <div className={s.page}>
        <Head title="Today" />
        <Panel title={views[0].cls.name} className={s.hollow}>
          <JoinCard
            classId={views[0].cls.id}
            code={views[0].cls.joinCode}
            link={joinLink(views[0].cls.joinCode)}
          />
        </Panel>
      </div>
    );

  const many = views.length > 1;
  const went = all.filter((p) => p.week.answered > 0).length;
  const days = weekDays(now);
  const seen = new Set<string>();
  const needs = views.flatMap((v) => {
    const user = new Map(v.students.map((x) => [x.seatId, x.userId]));
    return cardsFor(v, now).filter((x) => {
      const id = user.get(x.seatId)!;
      if (x.need === "steady" || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  });
  // a nudge is to practice: it goes to those who have not been
  const quiet = views
    .map((v) => ({
      classId: v.cls.id,
      seatIds: v.students
        .filter((p) => (p.need === "idle" || p.need === "new") && canNudge(p.nudgedAt, now))
        .map((p) => p.seatId),
    }))
    .filter((x) => x.seatIds.length);
  const quietCount = quiet.reduce((n, x) => n + x.seatIds.length, 0);

  // one suggestion: the class with the clearest weak spot
  const pick = views
    .flatMap((v) =>
      suggestionsFor(v, read, now)
        .slice(0, 1)
        .map((sg) => ({ v, sg }))
    )
    .filter((x) => x.v.students.length)
    .sort((a, b) => b.sg.below / b.v.students.length - a.sg.below / a.v.students.length)[0];

  const day = today(now);
  const lateFrom = new Date(Date.parse(`${day}T12:00:00Z`) - LATE_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const out = views
    .flatMap((v) => v.assignments.map((a) => ({ a, v })))
    .filter(({ a }) => (a.due_on >= day ? true : a.due_on >= lateFrom && a.done < a.of))
    .sort((x, y) => x.a.due_on.localeCompare(y.a.due_on));

  return (
    <AssignRoom kit={assignKit(read, now)}>
      <div className={s.page}>
        <Head title="Today" />
        <div className={t.today}>
          <Panel label="This week" className={`${t.side} ${s.now}`}>
            <Ring
              value={went / all.length}
              label={`${outOf(went, all.length)} practiced this week`}
              tone={shareTone(went / all.length)}
            >
              <b>
                {went}
                <small> of {all.length}</small>
              </b>
              practiced
            </Ring>
            <DayBars
              label="Students who practiced on each of the last seven days"
              bars={days.map((d, i) => ({
                name: letterOf(d),
                value: all.filter((p) => p.week.byDay[i] > 0).length,
              }))}
            />
            {many && (
              <ul className={t.classes}>
                {views.map((v) => (
                  <li key={v.cls.id}>
                    <Way href={`/school/classes/${v.cls.id}`} className={t.class}>
                      <span>{v.cls.name}</span>
                      <small>
                        {v.students.length
                          ? outOf(
                              v.students.filter((p) => p.week.answered > 0).length,
                              v.students.length
                            )
                          : "No students yet"}
                      </small>
                    </Way>
                  </li>
                ))}
              </ul>
            )}
            {pick && (
              <div className={t.next}>
                <small>Assign next</small>
                <b>{pick.sg.name}</b>
                <span>
                  {why(pick.sg, pick.v.students.length)}
                  {many ? `, ${pick.v.cls.name}` : ""}
                </span>
                <AssignButton
                  start={{ classId: pick.v.cls.id, skillId: pick.sg.skillId }}
                  hears={`Assign ${pick.sg.name}`}
                />
              </div>
            )}
          </Panel>

          <Panel
            title="Needs you"
            className={s.reach}
            action={
              quietCount > 0 ? (
                <NudgeButton
                  classId={quiet[0].classId}
                  seatIds={quiet[0].seatIds}
                  more={quiet.slice(1)}
                  label={`Nudge ${quietCount} quiet ${quietCount === 1 ? "student" : "students"}`}
                />
              ) : undefined
            }
          >
            {needs.length ? (
              <div className={s.scroll}>
                <People people={needs} letters={days.map(letterOf)} byClass={many} first={12} />
              </div>
            ) : (
              <Empty title="Nobody, today">Everyone practiced this week and no one is stuck.</Empty>
            )}
          </Panel>

          <Panel title="Homework" className={s.reach}>
            {out.length ? (
              <div className={s.scroll}>
                <Pieces pieces={out.map(({ a, v }) => pieceOf(a, v, now, { withClass: many }))} />
              </div>
            ) : (
              <Empty title="Nothing out" action={<AssignButton tone="quiet" />}>
                What you assign shows here with who has done it.
              </Empty>
            )}
          </Panel>
        </div>
      </div>
    </AssignRoom>
  );
}
