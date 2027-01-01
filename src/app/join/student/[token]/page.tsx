/*
 * A student opens their parent's invite. Signed out, they make their account first and come back
 * here. Signed in as a student, they read who invited them and choose; either way the free test is
 * next, or their portal when they are not new. The rules and the threat model are in src/lib/parent/student-invites.ts.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import { kit } from "@/components/portal-kit/kit";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { afterInvite } from "@/lib/parent/after-invite";
import { INVITE_TOKEN_PATTERN } from "@/lib/parent/invite-core";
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

// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: "Your invite",
  // to no other site. Not "no-referrer": a form pressed before the page's scripts came was then refused as if it
  // came from somewhere else (2027-01-01)
  referrer: "same-origin",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  closed: "This link was already used. Each link works once.",
  expired: "This link has expired or was canceled. Ask your parent to send a new one.",
  full: `Your account already has ${STUDENT_INVITE_LIMITS.maxParents} parents connected. Disconnect one in Account first.`,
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
  const { data: me } = await supabase
    .from("users")
    .select("id, role, first_name, email")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  const invite = valid
    ? await viewStudentInvite(token, supabase, new Date(), me?.id as string | undefined)
    : { state: "missing" as const };
  const own = invite.state === "open" && invite.parent.id === me?.id;
  const student = me?.role === "student";
  // the free test for someone new, their own portal for anyone else (after-invite.ts)
  const next = await afterInvite(clerkId);

  // a link that failed the pattern check comes back to the fixed path, never to text from the address
  const back = valid ? studentInvitePath(token) : "/join/student/";
  // why the last try did not go through, above any card for an open link (a closed or unknown link
  // is explained by its own card)
  const problem =
    invite.state === "open" && error && ERRORS[error] ? (
      <p className={frame.problem} role="alert">
        {ERRORS[error]}
      </p>
    ) : null;

  if (own)
    return (
      <JoinFrame title="This is your own link">
        {problem}
        <p className={frame.meta}>
          Send it to your student. They open it on their own phone or computer and make their
          account there.
        </p>
        <div className={frame.actions}>
          <SwitchAccount backTo={back} className={kit.quiet} />
        </div>
      </JoinFrame>
    );
  if (invite.state === "open" && !student)
    return (
      <JoinFrame title="Use your student account">
        {problem}
        <p className={frame.meta}>
          This is a parent, tutor or admin account. Sign in with your own student account to connect
          with {invite.parent.firstName}.
        </p>
        <div className={frame.actions}>
          <Link className={kit.quiet} href={next}>
            Go to your portal
          </Link>
          <SwitchAccount backTo={back} className={kit.quiet} />
        </div>
      </JoinFrame>
    );
  if (invite.state === "open")
    return (
      <JoinFrame title={`${invite.parent.firstName} invited you`}>
        {problem}
        <p>Connect your account so they can see your progress?</p>
        <p className={frame.meta}>
          The invite is from {invite.parent.name}
          {invite.parent.email ? ` (${invite.parent.email})` : ""}. Only connect if you know them.
        </p>
        <p className={frame.meta}>
          They will see your practice, scores, sessions and plan. They won&rsquo;t see your answers.
          You can disconnect any time in Account.
        </p>
        <div className={frame.actions}>
          <form action={acceptStudentInviteAction}>
            <input type="hidden" name="token" value={token} />
            <button type="submit" className={kit.go}>
              Connect
            </button>
          </form>
          <form action={declineStudentInviteAction}>
            <input type="hidden" name="token" value={token} />
            <button type="submit" className={kit.quiet}>
              Don&rsquo;t connect
            </button>
          </form>
        </div>
        {next === STUDENT_INVITE_NEXT && (
          <p className={frame.meta}>Either way, your free test is next.</p>
        )}
      </JoinFrame>
    );
  const onward = next === STUDENT_INVITE_NEXT ? "Go to your free test" : "Go to your portal";
  if (invite.state === "connected")
    return (
      <JoinFrame title="You’re connected">
        <p className={frame.meta}>
          Your parent can see your progress now. You can disconnect any time in Account.
        </p>
        <div className={frame.actions}>
          <Link className={kit.go} href={next}>
            {onward}
          </Link>
        </div>
      </JoinFrame>
    );
  const parent = me?.role === "parent";
  return (
    <JoinFrame
      title={
        invite.state === "used"
          ? "This link was already used"
          : invite.state === "expired"
            ? "This link has expired or was canceled"
            : "This link doesn’t work"
      }
    >
      <p className={frame.meta}>
        {parent
          ? "Links like this are for students. To connect with yours, send them a new one from your portal."
          : invite.state === "used"
            ? "Each link works once. To connect now, ask your parent to send a new one."
            : "Ask your parent to send a new one."}
      </p>
      <div className={frame.actions}>
        <Link className={kit.quiet} href={parent ? "/dashboard/parent" : next}>
          {parent ? "Go to your portal" : onward}
        </Link>
        <SwitchAccount backTo={back} className={kit.quiet} />
      </div>
    </JoinFrame>
  );
}
