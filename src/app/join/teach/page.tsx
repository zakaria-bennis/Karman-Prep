/* Where the email to an accepted applicant leads: they sign up or in with the email they applied with, and open their
 * tutor account. The rules are in src/lib/apply/open-account.ts. */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { kit } from "@/components/portal-kit/kit";
import { openingFor } from "@/lib/apply/open-account";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { openTutorAccountAction } from "./actions";

export const metadata: Metadata = {
  title: "Your tutor account",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
const PAGE = "/join/teach";

export default async function JoinTeachPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const { userId } = await safeAuth();
  if (!userId) redirect(`/auth/sign-up?redirect_url=${encodeURIComponent(PAGE)}`);
  const { clerkId, isImpersonating } = await resolveEffectiveClerkId(userId);
  // straight from sign-up, before any page has made their account's record
  if (!isImpersonating) await ensureUserRow(clerkId);
  const state = await openingFor(clerkId).catch((e: unknown) => {
    console.error("[join/teach]", e instanceof Error ? e.message : e);
    return null;
  });
  if (!state)
    return (
      <JoinFrame title="That didn’t load">
        <p className={frame.meta}>Your link is still good. Try again in a minute.</p>
        <div className={frame.actions}>
          <a className={kit.go} href={PAGE}>
            Try again
          </a>
        </div>
      </JoinFrame>
    );
  if (state === "tutor") redirect("/tutor");

  if (state === "ready")
    return (
      <JoinFrame title="Open your tutor account">
        <p className={frame.meta}>
          Next, you connect your calendar, Zoom and your bank. It takes a few minutes.
        </p>
        {error && (
          <p role="alert" className={frame.meta}>
            That didn&rsquo;t go through. Try again.
          </p>
        )}
        <form action={openTutorAccountAction} className={frame.actions}>
          <button type="submit" className={kit.go}>
            Open my tutor account
          </button>
        </form>
      </JoinFrame>
    );

  const taken = state === "taken";
  return (
    <JoinFrame title={taken ? "This account is in use" : "Use the email you applied with"}>
      <p className={frame.meta}>
        {taken
          ? "It already belongs to a student, a parent, a school or a tutor with their own students. Reply to the email we sent you, and we’ll set up your tutor account."
          : "Your tutor account opens with the email on your application. The link in our email works once, for 30 days. If it has run out, reply to that email."}
      </p>
      <div className={frame.actions}>
        {!taken && <SwitchAccount backTo={PAGE} className={kit.go} />}
        <Link className={kit.quiet} href="/portal">
          Go to your portal
        </Link>
      </div>
    </JoinFrame>
  );
}
