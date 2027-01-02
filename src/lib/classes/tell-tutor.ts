import "server-only";
/* Tells a class that another tutor teaches it now, and tells both tutors. Never throws. */
import { adb } from "@/lib/admin/portal/db";
import { classGiven, classGone, classTutor } from "@/lib/mail/class";
import { links, nameOf, people, rows } from "@/lib/mail/runs/kit";
import { calendarOf, daysOf, readersOf, tellEach } from "./tell";

type Cohort = { id: string; name: string; tutor_user_id: string };
const classOf = async (id: string) =>
  (
    await rows<Cohort>(
      adb().from("cohorts").select("id, name, tutor_user_id").eq("id", id).limit(1)
    )
  )[0];
const schedule = () => links.tutor("?page=schedule");

/** A new class, to the tutor who has it. */
export async function tellTutorGiven(cohortId: string): Promise<void> {
  try {
    const c = await classOf(cohortId);
    if (!c) return;
    const now = new Date().toISOString();
    const { tutor } = await readersOf(c.id, c.tutor_user_id, now);
    if (!tutor) return;
    await tellEach(
      `${c.id}:${now}`,
      "class-given",
      [{ to: tutor, child: null, isTutor: true }],
      () => classGiven({ className: c.name, students: 0, session: null, url: schedule() })
    );
  } catch (e) {
    console.error("[classes] the tutor of a new class was not told", e);
  }
}

/** `stays`: the one it leaves is still a tutor here. One who is not hears nothing of it. */
export async function tellTutorChanged(
  cohortId: string,
  wasId: string,
  stays: boolean
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const c = await classOf(cohortId);
    // given back in the meantime: nobody is told of a change that is not there
    if (!c || c.tutor_user_id === wasId) return;
    const [{ tutor, readers }, days, was] = await Promise.all([
      readersOf(c.id, c.tutor_user_id, now),
      daysOf(c.id),
      people(adb(), [wasId]),
    ]);
    const students = readers.filter((r) => !r.isTutor && !r.child).length;
    await tellEach(`${c.id}:${now}`, "class-tutor", readers, (r) =>
      r.isTutor
        ? classGiven({
            className: c.name,
            students,
            session: days.next(r.to.time_zone),
            url: schedule(),
          })
        : classTutor({
            className: c.name,
            student: r.child ? nameOf(r.child) : null,
            tutor: nameOf(tutor, "A new tutor"),
            url: calendarOf(r),
          })
    );
    if (stays) await tellGone(c, was.get(wasId), false, now);
  } catch (e) {
    console.error("[classes] a new tutor was not told of", e);
  }
}

const tellGone = (
  c: Cohort,
  to: Awaited<ReturnType<typeof readersOf>>["tutor"],
  closed: boolean,
  now: string
) =>
  to
    ? tellEach(`${c.id}:${now}`, "class-gone", [{ to, child: null, isTutor: true }], () =>
        classGone({ className: c.name, closed, url: schedule() })
      )
    : 0;

/** The class was closed while it had days to come. */
export async function tellTutorClosed(cohortId: string): Promise<void> {
  try {
    const c = await classOf(cohortId);
    if (!c) return;
    const who = await people(adb(), [c.tutor_user_id]);
    await tellGone(c, who.get(c.tutor_user_id), true, new Date().toISOString());
  } catch (e) {
    console.error("[classes] the tutor of a closed class was not told", e);
  }
}
