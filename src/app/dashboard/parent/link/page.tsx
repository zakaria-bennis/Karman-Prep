// ============================================================
// /dashboard/parent/link — connect a student. Two ways: send your
// student a link (they make their account and say yes; the rules are
// in src/lib/parent/student-invites.ts), or type the code from their
// own invite (their Settings, under "Invite a parent"), which they then
// confirm (src/lib/parent/invites.ts). Lists the invites waiting on a
// student, the links sent and the students connected, with cancel and
// disconnect.
// ============================================================

import type { Metadata } from "next";
import { Panel, PortalShell, Row } from "@/components/portal";
import { InviteStudentButton } from "@/components/parent/InviteStudentButton";
import { LinkStudentForm } from "@/components/parent/LinkStudentForm";
import { PARENT_SETTINGS, parentNav } from "@/components/parent/ParentShell";
import { ActionMessage } from "@/components/school/SchoolShell";
import { requireParentContext } from "@/lib/parent/server";
import { STUDENT_INVITE_LIMITS, type InviteStatus } from "@/lib/parent/student-invite-model";
import { claimsWaiting } from "@/lib/parent/invites";
import { listStudentInvites } from "@/lib/parent/student-invites";
import { cancelStudentInviteAction, disconnectStudentAction } from "../invite-actions";
import "@/components/portal-extras/forms.css";

export const metadata: Metadata = { title: "Link a student" };
export const dynamic = "force-dynamic";

const STATUS: Record<InviteStatus, string> = {
  waiting: "Waiting",
  connected: "Connected",
  declined: "Not accepted",
  cancelled: "Cancelled",
  expired: "Expired",
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export default async function ParentLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const ctx = await requireParentContext();
  const { error, done } = await searchParams;
  const first = ctx.children[0];
  const [invites, waiting] = ctx.isAdmin
    ? [[], []]
    : await Promise.all([listStudentInvites(ctx.viewer.userId), claimsWaiting(ctx.viewer.userId)]);

  return (
    <PortalShell
      portal="Parent"
      nav={
        first ? parentNav(first) : [{ href: "/dashboard/parent", label: "Students", icon: "child" }]
      }
      title="Link a student"
      name={ctx.viewer.firstName}
      accountDetail={ctx.viewer.email}
      home="/dashboard/parent"
      settingsHref={PARENT_SETTINGS}
    >
      <Panel>
        <ActionMessage error={error} done={done} />
        {ctx.isAdmin ? null : (
          <section aria-labelledby="send-main">
            <h2 className="kp-title" id="send-main">
              Send a link
            </h2>
            <p className="kp-meta">
              Your student makes their account, connects it to yours and takes the free test. Each
              link works once, for {STUDENT_INVITE_LIMITS.ttlDays} days.
            </p>
            <InviteStudentButton />
          </section>
        )}
        {waiting.length ? (
          <section aria-labelledby="waiting-main">
            <h2 className="kp-title" id="waiting-main">
              Waiting
            </h2>
            {waiting.map((w) => (
              <Row
                key={`${w.studentFirstName}-${w.expiresAt}`}
                title={`Waiting for ${w.studentFirstName} to confirm`}
                sub={`Works until ${day(w.expiresAt)}`}
              />
            ))}
          </section>
        ) : null}
        {invites.length ? (
          <section aria-labelledby="links-main">
            <h2 className="kp-title" id="links-main">
              Links
            </h2>
            {invites.map((inv) => (
              <Row
                key={inv.id}
                title={
                  inv.status === "connected" && inv.studentName
                    ? `Connected with ${inv.studentName}`
                    : STATUS[inv.status]
                }
                sub={
                  inv.status === "waiting"
                    ? `Works until ${day(inv.expiresAt)}`
                    : `Made ${day(inv.createdAt)}`
                }
                right={
                  inv.status === "waiting" ? (
                    <form action={cancelStudentInviteAction}>
                      <input type="hidden" name="id" value={inv.id} />
                      <button className="kp-textbtn" type="submit">
                        Cancel
                      </button>
                    </form>
                  ) : undefined
                }
              />
            ))}
          </section>
        ) : null}
        {ctx.children.length && !ctx.isAdmin ? (
          <section aria-labelledby="connected-main">
            <h2 className="kp-title" id="connected-main">
              Connected
            </h2>
            {ctx.children.map((child) => (
              <Row
                key={child.id}
                title={child.name}
                right={
                  <form action={disconnectStudentAction}>
                    <input type="hidden" name="id" value={child.id} />
                    <button className="kp-textbtn" data-tone="danger" type="submit">
                      Disconnect
                    </button>
                  </form>
                }
              />
            ))}
          </section>
        ) : null}
        <section aria-labelledby="link-main">
          <h2 className="kp-title" id="link-main">
            Student code
          </h2>
          <p className="kp-meta">
            The code is in your student&rsquo;s invite email. They send it from their Settings,
            under Invite a parent.
          </p>
          {ctx.isAdmin ? <LinkStudentForm /> : <LinkStudentForm quiet />}
        </section>
      </Panel>
    </PortalShell>
  );
}
