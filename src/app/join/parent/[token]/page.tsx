/*
 * An adult opens a student's invite link, signed in, and asks to be connected. The student then
 * confirms them by name in their own Settings; until then this page says so and shows nothing of
 * the student. The rules and the threat model are in src/lib/parent/invites.ts.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, Cta, Panel, PortalShell, SectionHeader } from "@/components/portal";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { viewInvite } from "@/lib/parent/invites";
import { PARENT_LINK_TOKEN_PATTERN } from "@/lib/parent/parent-invite-model";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { untypedAdmin } from "@/lib/school/db";
import { claimParentInviteAction } from "./actions";
import "@/components/portal-extras/forms.css";

// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: "Parent invite",
  referrer: "no-referrer",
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
    .select("id, first_name, email")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  const view =
    valid && me
      ? await viewInvite({ token }, me.id as string)
      : { outcome: "missing" as const, studentFirstName: null };
  const first = view.studentFirstName ?? "your student";

  return (
    <PortalShell
      portal="Parent"
      nav={[{ href: "/dashboard/parent", label: "Parent portal", icon: "child" }]}
      title="Parent invite"
      name={(me?.first_name as string | null) ?? null}
      accountDetail={(me?.email as string | null) ?? null}
      home="/dashboard/parent"
    >
      <Panel>
        {view.outcome === "self" ? (
          <Card>
            <SectionHeader title="This is your own invite" />
            <p className="kp-meta">
              Send this link to your parent. They open it signed in to their own account, then you
              confirm them here in Settings.
            </p>
            <Link className="kp-link" href="/dashboard/student">
              Back to your portal
            </Link>
          </Card>
        ) : view.outcome === "claimed" && error === "role" ? (
          <Card>
            <SectionHeader title="Use a parent account" />
            <p className="kp-meta">
              This account is already a student or tutor account. A parent needs an account of their
              own to follow {first}.
            </p>
            <SwitchAccount backTo={page} />
          </Card>
        ) : view.outcome === "claimed" ? (
          <section aria-labelledby="invite-main">
            <h2 className="kp-title" id="invite-main">
              Link your account to {first}
            </h2>
            <p className="kp-meta">
              {first} confirms it in their own account. Then you&rsquo;ll see their week, progress,
              sessions and billing in the parent portal.
            </p>
            <form action={claimParentInviteAction}>
              <input type="hidden" name="token" value={token} />
              <Cta type="submit">Ask {first} to confirm</Cta>
            </form>
          </section>
        ) : view.outcome === "yours" ? (
          <Card>
            <SectionHeader title={`Waiting for ${first}`} />
            <p className="kp-meta">
              {first} confirms it in their Settings. They&rsquo;ll appear in your parent portal once
              they do.
            </p>
            <Link className="kp-link" href="/dashboard/parent">
              Open the parent portal
            </Link>
          </Card>
        ) : (
          <Card>
            <SectionHeader
              title={
                view.outcome === "taken"
                  ? "Someone else opened this link"
                  : view.outcome === "closed"
                    ? "This link was already used"
                    : "This link doesn’t work"
              }
            />
            <p className="kp-meta">
              {view.outcome === "taken"
                ? "Each link is for one person. Ask your student to make a new one."
                : view.outcome === "closed"
                  ? "If it was you, your student is already in your parent portal."
                  : "It may have expired. Ask your student to make a new one from Invite a parent."}
            </p>
            <Link className="kp-link" href="/dashboard/parent">
              Open the parent portal
            </Link>
          </Card>
        )}
      </Panel>
    </PortalShell>
  );
}
