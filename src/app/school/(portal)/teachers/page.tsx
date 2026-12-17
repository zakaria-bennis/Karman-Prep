/*
 * Teachers: who runs Karman at the school. Invite a teacher or an admin by email (they sign in with
 * that email and their classes open), change a role, remove someone; classes left without a teacher
 * are listed to hand on. Admins only.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { requireSchoolAdmin, visibleClasses } from "@/lib/school/access";
import { loadInvites, loadMembers } from "@/lib/school/teachers";
import { Panel } from "@/components/portal-kit/kit";
import { InviteForm, MemberActions, RetryButton, RevokeInvite } from "../../_portal/TeacherTools";
import { Chevron, Head, Who } from "../../_portal/bits";
import { agoIn } from "../../_portal/dates";
import s from "../../_portal/school.module.css";

export const metadata: Metadata = { title: "Teachers" };

export default async function TeachersPage() {
  const ctx = await requireSchoolAdmin();
  const [members, invites, classes] = await Promise.all([
    loadMembers(ctx.school.id),
    loadInvites(ctx.school.id),
    visibleClasses(ctx),
  ]);
  const orphans = classes.filter((c) => !c.teacherUserId);
  return (
    <div className={s.page}>
      <Head title="Teachers" back={{ href: "/school/overview", label: "School" }} />
      <div className={s.duo}>
        <div className={s.stack}>
          <Panel title="People" action={<span className={s.count}>{members.length}</span>}>
            <ul className={s.rows}>
              {members.map((m) => (
                <li key={m.userId} className={s.row}>
                  <Who name={m.name} />
                  <span className={s.rowText}>
                    <b>
                      {m.name}
                      {m.userId === ctx.viewer.userId ? " (you)" : ""}
                    </b>
                    <small>
                      {m.role === "admin" ? "Admin" : "Teacher"}. {m.classes}{" "}
                      {m.classes === 1 ? "class" : "classes"}
                      {m.email ? `. ${m.email}` : ""}
                    </small>
                  </span>
                  <span className={s.rowEnd}>
                    {m.userId !== ctx.viewer.userId && (
                      <MemberActions userId={m.userId} name={m.name} role={m.role} />
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          {orphans.length > 0 && (
            <Panel
              title="Need a teacher"
              action={<span className={s.count}>{orphans.length}</span>}
            >
              <ul className={s.rows}>
                {orphans.map((c) => (
                  <li key={c.id}>
                    <Link href={`/school/classes/${c.id}`} className={`${s.row} ${s.plain}`}>
                      <span className={s.rowText}>
                        <b>{c.name}</b>
                        <small>Open it and pick a teacher under Settings</small>
                      </span>
                      <span className={s.rowEnd}>
                        <Chevron />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <div className={s.stack}>
          <Panel title="Invite">
            <InviteForm />
          </Panel>
          {invites === null ? (
            <Panel title="Invited">
              <p className={s.note} role="alert">
                This didn&apos;t load. Check the connection and try again.
              </p>
              <div>
                <RetryButton />
              </div>
            </Panel>
          ) : (
            invites.length > 0 && (
              <Panel title="Invited" action={<span className={s.count}>{invites.length}</span>}>
                <ul className={s.rows}>
                  {invites.map((i) => (
                    <li key={i.id} className={`${s.row} ${s.plain}`}>
                      <span className={s.rowText}>
                        <b>{i.email}</b>
                        <small>
                          {i.role === "admin" ? "Admin" : "Teacher"}. Invited {agoIn(i.sentAt)}
                        </small>
                      </span>
                      <span className={s.rowEnd}>
                        <RevokeInvite inviteId={i.id} />
                      </span>
                    </li>
                  ))}
                </ul>
                <p className={s.note}>They sign in at karmanprep.com/school with that email.</p>
              </Panel>
            )
          )}
        </div>
      </div>
    </div>
  );
}
