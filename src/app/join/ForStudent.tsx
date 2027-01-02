// A student's link opened from a parent's or a tutor's account: /join, /join/[code] and /join/class. Those
// accounts can't join a group or a class, so the page says whose link it is instead of sending them to
// their own portal without a word.
import Link from "next/link";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { kit } from "@/components/portal-kit/kit";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";

/** Whether this account is a parent's or a tutor's, and the account it is; null for anyone who may be a
 *  student, a brand-new account included. */
export async function notStudent(
  userId: string
): Promise<{ who: "parent" | "tutor"; clerkId: string } | null> {
  const { clerkId } = await resolveEffectiveClerkId(userId);
  const role = await resolveEffectiveRole(clerkId);
  if (role === "parent") return { who: "parent", clerkId };
  return role === "tutor" || role === "affiliate_tutor" ? { who: "tutor", clerkId } : null;
}

/** A new account with no record yet: it is asked who it is for before anything takes it for a student's. */
export async function unasked(userId: string): Promise<boolean> {
  const { clerkId } = await resolveEffectiveClerkId(userId);
  return (await resolveEffectiveRole(clerkId)) === null;
}

export function ForStudent({
  who,
  own = false,
  what,
  backTo,
}: {
  who: "parent" | "tutor";
  /** The tutor's own link. */
  own?: boolean;
  /** What the link does for the student who opens it. */
  what: string;
  backTo: string;
}) {
  return (
    <JoinFrame
      title={
        own
          ? "This is your own link"
          : who === "parent"
            ? "This link is for your student"
            : "This link is for a student"
      }
    >
      <p>
        {own
          ? "Send it to your students. They open it on their own phone or computer."
          : `They open it on their own phone or computer, signed in to their own account. ${what}`}
      </p>
      <div className={frame.actions}>
        <Link className={kit.go} href="/portal" prefetch={false}>
          Go to your portal
        </Link>
        {!own && <SwitchAccount backTo={backTo} className={kit.quiet} />}
      </div>
    </JoinFrame>
  );
}
