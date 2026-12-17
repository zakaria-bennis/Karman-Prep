/*
 * A student opens their parent's invite. Signed out, they make their account first and come back
 * here. Signed in as a student, they read who invited them and choose; either way the free test is
 * next. The rules and the threat model are in src/lib/parent/student-invites.ts.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, Cta, Panel, PortalShell, SectionHeader } from "@/components/portal";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { ActionMessage } from "@/components/school/SchoolShell";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { INVITE_TOKEN_PATTERN } from "@/lib/parent/invite-core";
import { PARENT_PLAN_WORDS } from "@/lib/parent/plan-rule";
import { mayConnectParent } from "@/lib/parent/plan-gate";
import { signUpForInvite } from "@/lib/parent/invite-resume";
import {
  STUDENT_INVITE_LIMITS,
  STUDENT_INVITE_NEXT,
  studentInvitePath,
} from "@/lib/parent/student-invite-model";
import { viewStudentInvite } from "@/lib/parent/student-invites";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { acceptStudentInviteAction, declineStudentInviteAction } from "./actions";
import "@/components/portal-extras/forms.css";

// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: "Your invite",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  closed: "This link was already used. Each link works once.",
  expired: "This link has expired. Ask your parent to send a new one.",
  full: `Your account already has ${STUDENT_INVITE_LIMITS.maxParents} parents connected. Disconnect one in Settings first.`,
  missing: "This link doesn't work. Ask your parent to send a new one.",
  account: "Your account isn't ready yet. Wait a moment and try again.",
};

export default async function JoinStudentPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ token }, { error }] = await Promise.all([params, searchParams]);
  const valid = INVITE_TOKEN_PATTERN.test(token);
  const { userId: realUserId } = await safeAuth();
  // Account first. ./start keeps the invite in this browser for a day and goes on to sign-up, which
  // comes back to this same link (src/lib/parent/invite-resume.ts); a malformed link still leads to
  // the free test, just without the invite.
  if (!realUserId)
    redirect(
      valid ? `${studentInvitePath(token)}/start` : signUpForInvite(token, STUDENT_INVITE_NEXT)
    );
  const { clerkId } = await resolveEffectiveClerkId(realUserId);
  await ensureUserRow(clerkId);
  const supabase = untypedAdmin();
  const [{ data: me }, invite] = await Promise.all([
    supabase
      .from("users")
      .select("id, role, first_name, email")
      .eq("clerk_id", clerkId)
      .maybeSingle(),
    valid ? viewStudentInvite(token, supabase) : Promise.resolve({ state: "missing" as const }),
  ]);
  const own = invite.state === "open" && invite.parent.id === me?.id;
  const student = me?.role === "student";
  // Free and Practice have no parent portal: the student reads why instead of a Connect button
  // (the action refuses too). Asked only when there is something to connect.
  const locked = invite.state === "open" && student && !own && !(await mayConnectParent(clerkId));

  return (
    <PortalShell
      portal="Student"
      nav={[{ href: STUDENT_INVITE_NEXT, label: "Free test", icon: "test" }]}
      title="Your invite"
      name={(me?.first_name as string | null) ?? null}
      accountDetail={(me?.email as string | null) ?? null}
      home={STUDENT_INVITE_NEXT}
    >
      <Panel>
        {/* a closed or unknown link is explained by its own card below */}
        {invite.state === "open" && !locked && error && ERRORS[error] ? (
          <ActionMessage error={ERRORS[error]} />
        ) : null}
        {own ? (
          <Card>
            <SectionHeader title="This is your own link" />
            <p className="kp-meta">
              Send it to your student. They open it on their own phone or computer and make their
              account there.
            </p>
            <SwitchAccount backTo={studentInvitePath(token)} />
          </Card>
        ) : invite.state === "open" && !student ? (
          <Card>
            <SectionHeader title="Use your student account" />
            <p className="kp-meta">
              This is a parent, tutor or admin account. Sign in with your own student account to
              connect with {invite.parent.firstName}.
            </p>
            <SwitchAccount backTo={studentInvitePath(token)} />
          </Card>
        ) : invite.state === "open" && locked ? (
          <Card>
            <SectionHeader title={PARENT_PLAN_WORDS.title} />
            <p className="kp-meta">{PARENT_PLAN_WORDS.say(invite.parent.firstName)}</p>
            <Link className="kp-link" href={STUDENT_INVITE_NEXT}>
              {PARENT_PLAN_WORDS.go}
            </Link>
          </Card>
        ) : invite.state === "open" ? (
          <section aria-labelledby="invite-main">
            <h2 className="kp-title" id="invite-main">
              {invite.parent.firstName} invited you
            </h2>
            <p>Connect your account so they can see your progress?</p>
            <p className="kp-meta">
              The invite is from {invite.parent.name}
              {invite.parent.email ? ` (${invite.parent.email})` : ""}. Only connect if you know
              them.
            </p>
            <p className="kp-meta">
              They will see your practice, scores, sessions and plan. They won&rsquo;t see your
              answers. You can disconnect any time in Settings.
            </p>
            <div className="kp-form">
              <form action={acceptStudentInviteAction}>
                <input type="hidden" name="token" value={token} />
                <Cta type="submit">Connect</Cta>
              </form>
              <form action={declineStudentInviteAction}>
                <input type="hidden" name="token" value={token} />
                <button className="kp-textbtn" type="submit">
                  Don&rsquo;t connect
                </button>
              </form>
            </div>
            <p className="kp-meta">Either way, your free test is next.</p>
          </section>
        ) : (
          <Card>
            <SectionHeader
              title={
                invite.state === "used"
                  ? "This link was already used"
                  : invite.state === "expired"
                    ? "This link has expired"
                    : "This link doesn’t work"
              }
            />
            <p className="kp-meta">
              {invite.state === "used"
                ? "Each link works once. If you already connected, you’re all set."
                : "Ask your parent to send a new one."}
            </p>
            <Link className="kp-link" href={STUDENT_INVITE_NEXT}>
              Go to your free test
            </Link>
          </Card>
        )}
      </Panel>
    </PortalShell>
  );
}
