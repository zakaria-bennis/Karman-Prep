/*
 * Teachers: who runs Karman at the school. Each person opens to their classes; a new one is added by
 * email (they sign in with it and their classes open). On the right, what waits: a class with nobody
 * on it, handed on where it stands, and the invites not taken up yet. Admins only.
 */
import type { Metadata } from "next";
import { requireSchoolAdmin } from "@/lib/school/access";
import { loadInvites, loadMembers, toPickFrom } from "@/lib/school/teachers";
import { count } from "@/components/portal-kit/format";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { AddTeacher, HandOn, Invited, RetryButton, Team } from "../../_portal/Team";
import { Head } from "../../_portal/bits";
import { agoIn } from "../../_portal/dates";
import { loadMine, namedApart } from "../../_portal/load";
import h from "../../_portal/homework.module.css";
import p from "../../_portal/people.module.css";
import s from "../../_portal/school.module.css";
import v from "../../_portal/overview.module.css";

export const metadata: Metadata = { title: "Teachers" };

export default async function TeachersPage() {
  const ctx = await requireSchoolAdmin();
  const [members, invites, read] = await Promise.all([
    loadMembers(ctx.school.id),
    loadInvites(ctx.school.id),
    loadMine(ctx),
  ]);
  const orphans = read.classes.filter((c) => !c.cls.teacherUserId);
  const waits = orphans.length > 0 || invites === null || invites.length > 0;
  const names = namedApart(
    orphans.map(({ cls, students }) => ({ ...cls, students: students.length }))
  );
  return (
    <div className={s.page}>
      <Head
        title="Teachers"
        back={{ href: "/school/overview", label: "School" }}
        actions={<AddTeacher />}
      />
      <div className={`${h.two} ${p.wide}`} data-one={!waits || undefined}>
        <Panel
          title="People"
          action={<span className={s.count}>{count(members.length)}</span>}
          className={s.reach}
        >
          <div className={s.scroll}>
            <Team
              members={members.map((m) => {
                const theirs = read.classes.filter((c) => c.cls.teacherUserId === m.userId);
                return {
                  userId: m.userId,
                  name: m.name,
                  email: m.email,
                  role: m.role,
                  you: m.userId === ctx.viewer.userId,
                  classes: theirs.map((c) => ({
                    id: c.cls.id,
                    name: c.cls.name,
                    students: c.students.length,
                  })),
                  students: new Set(theirs.flatMap((c) => c.students.map((x) => x.userId))).size,
                };
              })}
            />
          </div>
        </Panel>
        {waits && (
          <div className={`${v.stack} ${p.waits}`}>
            {orphans.length > 0 && (
              <Panel title="No teacher">
                <ul>
                  {orphans.map((c) => (
                    <HandOn
                      key={c.cls.id}
                      classId={c.cls.id}
                      name={names.get(c.cls.id)!}
                      teachers={toPickFrom(members)}
                    />
                  ))}
                </ul>
              </Panel>
            )}
            {invites === null ? (
              <Panel title="Invited">
                <Empty title="This didn't load" action={<RetryButton />} />
              </Panel>
            ) : (
              invites.length > 0 && (
                <Panel title="Invited">
                  <ul>
                    {invites.map((i) => (
                      <Invited
                        key={i.id}
                        id={i.id}
                        email={i.email}
                        line={`${i.role === "admin" ? "Administrator, invited" : "Invited"} ${agoIn(i.sentAt)}`}
                      />
                    ))}
                  </ul>
                </Panel>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
