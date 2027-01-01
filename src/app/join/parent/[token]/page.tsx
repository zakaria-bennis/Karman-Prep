/*
 * An adult opens a student's invite link, signed in, and asks to be connected. The student then
 * confirms them by name in their own Account; until then this page says so and shows nothing of
 * the student. The rules and the threat model are in src/lib/parent/invites.ts.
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
import { viewInvite } from "@/lib/parent/invites";
import { PARENT_LINK_TOKEN_PATTERN } from "@/lib/parent/parent-invite-model";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { untypedAdmin } from "@/lib/school/db";
import { claimParentInviteAction } from "./actions";

// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: "Parent invite",
  // to no other site. Not "no-referrer": a form pressed before the page's scripts came was then refused as if it
  // came from somewhere else (2027-01-01)
  referrer: "same-origin",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function JoinParentPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ token }, { error }] = await Promise.all([params, searchParams]);
  const valid = PARENT_LINK_TOKEN_PATTERN.test(token);
  const page = `/join/parent/${valid ? token : ""}`;
  const { userId: realUserId } = await safeAuth();
  if (!realUserId)
    redirect(
      `/auth/sign-in?redirect_url=${encodeURIComponent(valid ? page : "/dashboard/parent")}`
    );
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(realUserId);
  // a new adult comes here straight from sign-up, before any page has made their account's record:
  // without it the invite read "This link doesn't work" and could never be claimed
  // (only for a well-formed link: a made-up address makes no record)
  if (valid && !isImpersonating) await ensureUserRow(clerkId);
  const { data: me } = await untypedAdmin()
    .from("users")
    .select("id, role")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  const view =
    valid && me
      ? await viewInvite({ token }, me.id as string)
      : { outcome: "missing" as const, studentFirstName: null, used: false };
  const used = (view.outcome === "closed" || view.outcome === "self") && view.used;
  const first = view.studentFirstName ?? "your student";

  const student = me?.role === "student";
  const portal = student ? (
    <Link className={kit.quiet} href="/dashboard/student">
      Back to your portal
    </Link>
  ) : (
    <Link className={kit.quiet} href="/dashboard/parent">
      Open the parent portal
    </Link>
  );

  if (view.outcome === "self" && !view.over)
    return (
      <JoinFrame title="This is your own invite">
        <p className={frame.meta}>
          Send this link to your parent. They open it signed in to their own account, then you
          confirm them in Account, under Parent, tutor and class.
        </p>
        <div className={frame.actions}>{portal}</div>
      </JoinFrame>
    );
  if (view.outcome === "claimed" && error === "role")
    return (
      <JoinFrame title="Use a parent account">
        <p className={frame.meta}>
          This account is already a student or tutor account. A parent needs an account of their own
          to follow {first}.
        </p>
        <div className={frame.actions}>
          <SwitchAccount backTo={page} className={kit.quiet} />
        </div>
      </JoinFrame>
    );
  if (view.outcome === "claimed")
    return (
      <JoinFrame title={`Link your account to ${first}`}>
        <p className={frame.meta}>
          {first} confirms it in their own account. Then you&rsquo;ll see their week, progress,
          sessions and billing in the parent portal.
        </p>
        <form action={claimParentInviteAction} className={frame.actions}>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className={kit.go}>
            Ask {first} to confirm
          </button>
        </form>
      </JoinFrame>
    );
  if (view.outcome === "yours")
    return (
      <JoinFrame title={`Waiting for ${first}`}>
        <p className={frame.meta}>
          {first} confirms it in their Account. They&rsquo;ll appear in your parent portal once they
          do.
        </p>
        <div className={frame.actions}>{portal}</div>
      </JoinFrame>
    );
  return (
    <JoinFrame
      title={
        view.outcome === "taken"
          ? "Someone else opened this link"
          : used
            ? "This link was already used"
            : "This link doesn’t work"
      }
    >
      <p className={frame.meta}>
        {student
          ? "Each link is for one parent. Make a new one in Account, under Parent, tutor and class. The parent portal comes with Pro, the Cohort and Private."
          : view.outcome === "taken"
            ? "Each link is for one person. Ask your student to make a new one."
            : used
              ? "If it was you, your student is already in your parent portal."
              : "It may have expired. Ask your student to make a new one from Invite a parent."}
      </p>
      <div className={frame.actions}>
        {portal}
        <SwitchAccount backTo={page} className={kit.quiet} />
      </div>
    </JoinFrame>
  );
}
