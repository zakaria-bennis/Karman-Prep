/*
 * Today: what to teach, and who needs me (founder, 2026-12-26: simple, and easy to understand and use).
 * One skill when enough of a class misses it, else that no single lesson fits; beside it at most four
 * students and the homework that is out. The rules are src/lib/school/teach.ts; how a whole class is
 * doing is the class's own page.
 */
import type { Metadata } from "next";
import { closedClasses, requireSchoolContext } from "@/lib/school/access";
import { questionFromHomework } from "@/lib/school/lesson-question";
import type { ClassView, SchoolRead } from "@/lib/school/roster";
import { target72 } from "@/lib/school/skills72";
import { isQuiet, lessonFor, needsYou, slipOf, type Lesson } from "@/lib/school/teach";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { AssignRoom } from "../_portal/AssignRoom";
import { JoinCard } from "../_portal/ClassTools";
import { HomeworkOut, NeedsYou, type NeedRow, type QuietGroup } from "../_portal/NeedsYou";
import { OpenZoom } from "../_portal/OpenZoom";
import { SchoolTime } from "../_portal/SchoolTime";
import { NewClass } from "../_portal/NewClass";
import { Teach, type TeachClass } from "../_portal/Teach";
import { Head } from "../_portal/bits";
import { agoIn, today } from "../_portal/dates";
import {
  assignKit,
  canNudge,
  isOver,
  joinLink,
  loadMine,
  pieceOf,
  teachersFor,
} from "../_portal/load";
import s from "../_portal/school.module.css";
import t from "../_portal/today.module.css";

export const metadata: Metadata = { title: "Today" };

/** Homework past its day stays on Today for a week while someone still owes it. */
const LATE_DAYS = 7;
/** Classes whose homework is read with the page; a school admin may see dozens, and theirs is read when
 *  its question is opened. */
const READ_AHEAD = 6;

export default async function TodayPage() {
  const ctx = await requireSchoolContext();
  const now = new Date();
  const read = await loadMine(ctx, now);
  const views = read.classes.filter((v) => v.students.length);

  if (!read.classes.length) {
    const closed = (await closedClasses(ctx)).length > 0;
    return (
      <div className={s.page}>
        <Head title="Today" />
        <SchoolTime ctx={ctx} now={now} />
        <Panel label="Classes" className={s.hollow}>
          <Empty
            title={closed ? "No open classes" : "Make your first class"}
            action={<NewClass label="New class" teachers={await teachersFor(ctx)} />}
          >
            {closed
              ? "Make a new one, or open one again in Classes."
              : "It gets a code. Students type it and they're in."}
          </Empty>
        </Panel>
      </div>
    );
  }

  if (!views.length) {
    const { cls } = read.classes[0];
    return (
      <div className={s.page}>
        <Head title="Today" />
        <SchoolTime ctx={ctx} now={now} />
        <Panel title={cls.name} className={s.hollow}>
          <JoinCard
            classId={cls.id}
            code={cls.joinCode}
            link={joinLink(cls.joinCode)}
            over={isOver(ctx, now)}
          />
        </Panel>
      </div>
    );
  }

  const lessons = await teachIn(views, read, now);
  const many = views.length > 1;
  const work = outNow(views, now);
  return (
    <AssignRoom kit={assignKit(read, now, ctx.school.until)}>
      <div className={s.page}>
        <Head title="Today" actions={<OpenZoom classes={read.classes.map((v) => v.cls)} soon />} />
        <SchoolTime ctx={ctx} now={now} />
        <div className={t.today}>
          <Teach classes={lessons} first={neediest(lessons)} />
          <div className={t.side}>
            <NeedsYou {...needsIn(views, read, now)} />
            <HomeworkOut pieces={work.map(({ a, v }) => pieceOf(a, v, now, { withClass: many }))} />
          </div>
        </div>
      </div>
    </AssignRoom>
  );
}

/** Each class's lesson, with the question of its homework to teach it with. */
async function teachIn(
  views: readonly ClassView[],
  read: SchoolRead,
  now: Date
): Promise<TeachClass[]> {
  const day = today(now);
  const found = views.map((v) => ({
    v,
    lesson: lessonFor(
      v.students.map((p) => read.answers.get(p.userId) ?? []),
      now
    ),
  }));
  return Promise.all(
    found.map(async ({ v, lesson }): Promise<TeachClass> => {
      const skill = lesson.state === "teach" ? lesson : null;
      return {
        id: v.cls.id,
        name: v.cls.name,
        students: v.students.length,
        fresh: v.students.every((p) => !p.lastPracticedAt),
        lesson,
        // Today still says what to teach when the homework cannot be read
        found:
          skill && views.length <= READ_AHEAD
            ? await questionFromHomework(v, skill.skillId, skill.name, now).catch((e) => {
                console.error("[school] lesson homework not read", e);
                return null;
              })
            : null,
        out:
          (skill &&
            v.assignments.find(
              (a) =>
                a.kind === "skill_practice" &&
                !a.student_user_ids &&
                a.due_on >= day &&
                a.target_id &&
                target72(a.target_id) === skill.skillId
            )?.id) ||
          null,
      };
    })
  );
}

/** The class Today opens on: the largest share missing one skill, else one still too early to say. */
function neediest(classes: readonly TeachClass[]): string {
  const rank = ({ lesson, students }: { lesson: Lesson; students: number }) =>
    lesson.state === "teach" ? lesson.miss / students : 0;
  return [...classes].sort((a, b) => rank(b) - rank(a))[0].id;
}

function needsIn(
  views: readonly ClassView[],
  read: SchoolRead,
  now: Date
): { rows: NeedRow[]; quiet: QuietGroup | null } {
  const { rows, together } = needsYou(
    views.flatMap((v) =>
      v.students.map((p) => ({
        ...p,
        classId: v.cls.id,
        quiet: isQuiet(p, now),
        slip: slipOf(read.answers.get(p.userId) ?? [], now),
      }))
    )
  );
  const free = together.filter((p) => canNudge(p.nudgedAt, now));
  return {
    rows: rows.map((p) => ({
      seatId: p.seatId,
      classId: p.classId,
      name: p.name,
      why: p.slip
        ? `Slipping: ${p.slip.from}% to ${p.slip.to}% right`
        : p.lastPracticedAt
          ? `No practice since ${agoIn(p.lastPracticedAt, now)}`
          : "Has not started",
      act: p.slip ? "see" : "nudge",
      nudged: p.nudgedAt && !canNudge(p.nudgedAt, now) ? agoIn(p.nudgedAt, now) : null,
    })),
    quiet: together.length
      ? {
          count: together.length,
          to: [...new Set(free.map((p) => p.classId))].map((classId) => ({
            classId,
            seatIds: free.filter((p) => p.classId === classId).map((p) => p.seatId),
          })),
        }
      : null,
  };
}

/** The homework that is out, soonest due first, and what is up to a week late. */
function outNow(views: readonly ClassView[], now: Date) {
  const day = today(now);
  const lateFrom = new Date(Date.parse(`${day}T12:00:00Z`) - LATE_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return views
    .flatMap((v) => v.assignments.map((a) => ({ a, v })))
    .filter(({ a }) => a.due_on >= day || (a.due_on >= lateFrom && a.done < a.of))
    .sort((x, y) => x.a.due_on.localeCompare(y.a.due_on));
}
