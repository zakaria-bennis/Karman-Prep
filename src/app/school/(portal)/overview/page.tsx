/*
 * School: is it being used, for a principal. The week's ring over the last eight weeks and the practice
 * test average; every class with how many practiced; then the two things only an admin has, the
 * teachers and the bill. Admins only.
 */
import type { Metadata } from "next";
import { closedClasses, requireSchoolAdmin } from "@/lib/school/access";
import { examMonths, weeklySeries } from "@/lib/school/insights";
import { timeLeft } from "@/lib/school/terms";
import { loadInvites, loadMembers, toPickFrom } from "@/lib/school/teachers";
import { count, outOf } from "@/components/portal-kit/format";
import { DayBars, Empty, Panel, Ring, Stat, glass } from "@/components/portal-kit/kit";
import { SchoolTime } from "../../_portal/SchoolTime";
import { NewClass } from "../../_portal/NewClass";
import { Way } from "../../_portal/Way";
import { QUIET } from "../../_portal/btn";
import { Chevron, Done, Head, Who, shareTone } from "../../_portal/bits";
import { short, today } from "../../_portal/dates";
import { loadMine } from "../../_portal/load";
import p from "../../_portal/people.module.css";
import s from "../../_portal/school.module.css";
import v from "../../_portal/overview.module.css";

export const metadata: Metadata = { title: "School" };

/** The teachers' faces in their card: one line of them, with how many more. */
const FACES = 5;
/** The classes a phone and a tablet show here (.few in overview.module.css): the cards under them stay near. */
const FEW = 6;

const MONTH = (m: string) =>
  new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });

export default async function OverviewPage() {
  const ctx = await requireSchoolAdmin();
  const now = new Date();
  const [read, members, invites] = await Promise.all([
    loadMine(ctx, now),
    loadMembers(ctx.school.id),
    loadInvites(ctx.school.id),
  ]);
  const closed = !read.classes.length && (await closedClasses(ctx)).length > 0;
  const people = new Map(
    read.classes.flatMap((x) => x.students.map((st) => [st.userId, st] as const))
  );
  const all = [...people.values()];
  const active = all.filter((x) => x.week.answered > 0).length;
  const weeks = weeklySeries([...read.answers.values()], now, 8);
  const latest = examMonths(
    all.flatMap((x) => x.scored.map((e) => ({ completedAt: e.at, total: e.total })))
  ).at(-1);
  const share = all.length ? active / all.length : 0;
  const { days } = timeLeft(ctx.school.until, today(now));
  const noTeacher = read.classes.filter((c) => !c.cls.teacherUserId).length;

  return (
    <div className={s.page}>
      <Head title={ctx.school.name} />
      <SchoolTime ctx={ctx} now={now} />
      <div className={v.school}>
        <Panel title="Practiced" className={`${v.practiced} ${s.now}`}>
          {all.length ? (
            <>
              <Ring
                value={share}
                label={`${outOf(active, all.length)} students practiced this week`}
                tone={shareTone(share)}
              >
                <b data-long={all.length > 999 ? "4" : all.length > 99 ? "3" : undefined}>
                  {count(active)}
                  <small> of {count(all.length)}</small>
                </b>
                this week
              </Ring>
              <DayBars
                tall
                label="Students who practiced, each week for eight weeks"
                bars={weeks.map((w, i) => ({
                  // a date under every other bar, so they never touch on a phone
                  name:
                    i === weeks.length - 1
                      ? "Now"
                      : (weeks.length - 1 - i) % 2
                        ? ""
                        : short(w.start),
                  value: w.active,
                  say: w.active ? count(w.active) : undefined,
                }))}
              />
              {latest && (
                <Stat
                  value={String(latest.average)}
                  label={`Practice test average, ${MONTH(latest.month)}`}
                />
              )}
            </>
          ) : (
            <Empty title={closed ? "No students in a class" : "No students yet"}>
              Each week&apos;s practice shows here.
            </Empty>
          )}
        </Panel>

        <Panel
          title="Classes"
          action={
            read.classes.length ? (
              <span className={s.count}>{count(read.classes.length)}</span>
            ) : undefined
          }
          className={s.reach}
        >
          {read.classes.length ? (
            <div className={s.scroll}>
              <ul className={`${p.list} ${v.few}`}>
                {read.classes.map(({ cls, students }) => {
                  const n = students.length;
                  const went = students.filter((x) => x.week.answered > 0).length;
                  return (
                    <li key={cls.id}>
                      <Way href={`/school/classes/${cls.id}`} className={p.row}>
                        <Done done={went} of={n} quiet />
                        <span className={s.rowText}>
                          <b>{cls.name}</b>
                          <small data-late={!cls.teacherName || undefined}>
                            {cls.teacherName ?? "No teacher"}
                            {n ? `, ${outOf(went, n)} practiced` : ", no students yet"}
                          </small>
                        </span>
                        <Chevron />
                      </Way>
                    </li>
                  );
                })}
              </ul>
              {read.classes.length > FEW && (
                <Way href="/school/classes" className={`${QUIET} ${v.all}`}>
                  See all
                </Way>
              )}
            </div>
          ) : (
            <Empty
              title={closed ? "No open classes" : "No classes yet"}
              action={<NewClass label="New class" teachers={toPickFrom(members)} />}
            >
              {closed
                ? "Make a new one, or open one again in Classes."
                : "Teachers make their own, or make one here."}
            </Empty>
          )}
        </Panel>

        <div className={v.stack}>
          <Way href="/school/teachers" className={`${glass} ${v.card}`}>
            <span className={v.cardHead}>
              <b>Teachers</b>
              <Chevron />
            </span>
            <span className={v.faces}>
              {members.slice(0, FACES).map((m) => (
                <Who key={m.userId} name={m.name} />
              ))}
              {members.length > FACES && (
                <span className={s.count}>+{count(members.length - FACES)}</span>
              )}
            </span>
            <span className={v.line}>
              {[
                `${count(members.length)} ${members.length === 1 ? "person" : "people"}`,
                invites?.length ? `${count(invites.length)} invited` : null,
                noTeacher
                  ? `${noTeacher} ${noTeacher === 1 ? "class needs" : "classes need"} a teacher`
                  : null,
              ]
                .filter(Boolean)
                .join(", ")}
            </span>
          </Way>
          <Way href="/school/billing" className={`${glass} ${v.card}`}>
            <span className={v.cardHead}>
              <b>Billing</b>
              <Chevron />
            </span>
            <span className={v.big}>{count(days)}</span>
            <span className={v.line}>{days === 1 ? "day" : "days"} left</span>
          </Way>
        </div>
      </div>
    </div>
  );
}
