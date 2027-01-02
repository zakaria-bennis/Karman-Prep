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
import { ImTheStudent } from "@/components/parent/ImTheStudent";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { afterInvite } from "@/lib/parent/after-invite";
import { parentUnused } from "@/lib/parent/back-to-student";
import { INVITE_TOKEN_PATTERN } from "@/lib/parent/invite-core";
import { isLinkedFamily } from "@/lib/parent/messages";
import { signUpForInvite } from "@/lib/parent/invite-resume";
import {
  STUDENT_INVITE_LIMITS,
  STUDENT_INVITE_NEXT,
  studentInvitePath,
} from "@/lib/parent/student-invite-model";
import { viewStudentInvite, type InviteView } from "@/lib/parent/student-invites";
import { untypedAdmin } from "@/lib/school/db";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { acceptStudentInviteAction, declineStudentInviteAction } from "./actions";

// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: "Your invite",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  closed: "This link was already used. Each link works once.",
  expired: "This link has expired or was canceled. Ask your parent to send a new one.",
  full: `Your account already has ${STUDENT_INVITE_LIMITS.maxParents} parents connected. Disconnect one in your account first, under Parent, tutor and class.`,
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
    valid ? viewStudentInvite(token, supabase) : Promise.resolve<InviteView>({ state: "missing" }),
  ]);
  const own = invite.state === "open" && invite.parent.id === me?.id;
  const student = me?.role === "student";
  const signedInAs = me?.email ? `You're signed in as ${me.email}.` : "";
  const linkFor =
    invite.state === "open" && invite.forName ? `This link is for ${invite.forName}.` : "";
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
          <Link className={kit.go} href="/portal">
            Go to your portal
          </Link>
          <SwitchAccount backTo={back} className={kit.quiet} />
        </div>
      </JoinFrame>
    );
  const unused = !student && (await parentUnused(clerkId).catch(() => false));
  if (invite.state === "open" && !student)
    return (
      <JoinFrame title="Use your student account">
        {problem}
        <p className={frame.meta}>
          This is a parent, tutor or admin account. Sign in with your own student account to connect
          with {invite.parent.firstName}.
        </p>
        {unused && (
          <p className={frame.meta}>
            Did you pick &ldquo;I&rsquo;m a parent&rdquo; by mistake? This account can be yours.
          </p>
        )}
        <div className={frame.actions}>
          {unused && <ImTheStudent next={back} className={kit.go} />}
          <Link className={kit.quiet} href={next}>
            Go to your portal
          </Link>
          <SwitchAccount backTo={back} className={kit.quiet} />
        </div>
      </JoinFrame>
    );
  if (invite.state === "open" && me && (await isLinkedFamily(invite.parent.id, me.id)))
    return (
      <JoinFrame title={`You and ${invite.parent.firstName} are already connected`}>
        {problem}
        <p className={frame.meta}>
          {invite.parent.name} can already see your progress. You can disconnect any time in your
          account, under Parent, tutor and class.
        </p>
        <p className={frame.meta}>
          {linkFor} {signedInAs} If the link is for your brother or sister, they open it with their
          own account.
        </p>
        <div className={frame.actions}>
          <Link className={kit.go} href={next}>
            Continue
          </Link>
          <SwitchAccount backTo={back} className={kit.quiet} />
        </div>
      </JoinFrame>
    );
  if (invite.state === "open")
    return (
      <JoinFrame title={`${invite.parent.firstName} invited you`}>
        {problem}
        {linkFor && <p>{linkFor}</p>}
        <p>Connect your account so they can see your progress?</p>
        <p className={frame.meta}>
          The invite is from {invite.parent.name}
          {invite.parent.email && invite.parent.email !== invite.parent.name
            ? ` (${invite.parent.email})`
            : ""}
          . Only connect if you know them.
        </p>
        <p className={frame.meta}>
          They will see your practice, scores, sessions and plan. They won&rsquo;t see your answers.
          You can disconnect any time in your account, under Parent, tutor and class.
        </p>
        <p className={frame.meta}>
          {signedInAs} If this one is for your brother or sister, leave it for them.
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
        <div className={frame.actions}>
          <SwitchAccount backTo={back} className={kit.quiet} />
        </div>
      </JoinFrame>
    );
  // a second link for the same child closes as they connect by the first: nothing is left to ask for
  const linked = Boolean(invite.parentId && me && (await isLinkedFamily(invite.parentId, me.id)));
  const used = invite.state === "used" || linked;
  const parent = me?.role === "parent";
  return (
    <JoinFrame
      title={
        used
          ? "This link was already used"
          : invite.state === "expired"
            ? "This link has expired or was canceled"
            : "This link doesn’t work"
      }
    >
      <p className={frame.meta}>
        {parent
          ? "Links like this are for students. To connect with yours, send them a new one from your portal."
          : linked
            ? "Each link works once. If you already connected, you’re all set."
            : "Ask your parent to send a new one."}
      </p>
      <div className={frame.actions}>
        <Link className={kit.quiet} href={parent ? "/dashboard/parent" : next}>
          {!parent && next === STUDENT_INVITE_NEXT ? "Go to your free test" : "Go to your portal"}
        </Link>
        <SwitchAccount backTo={back} className={kit.quiet} />
      </div>
    </JoinFrame>
  );
}
