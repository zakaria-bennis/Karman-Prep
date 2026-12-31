"use client";
// What the school portal says to someone it does not open for (no-school/page.tsx), and the way on.
import Link from "next/link";
import { Panel } from "@/components/portal-kit/kit";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { CONTACT } from "@/lib/marketing/offer";
import { GO, QUIET } from "./btn";
import s from "./school.module.css";

export function NoSchool({
  email,
  closed,
  home,
  viewing,
}: {
  email: string | null;
  /** Their school, when it was closed, and whether they are one of its administrators. */
  closed: { name: string; admin: boolean } | null;
  home: string;
  viewing: boolean;
}) {
  const { signOutTo, leaving, stuck } = useSignOut();
  const title = closed
    ? `The Karman account of ${closed.name} is closed`
    : "This account has no school access";
  return (
    <Panel label={title} className={`${s.hollow} ${s.shut}`}>
      <h1>{title}</h1>
      <p className={s.says}>
        {closed
          ? `The school's classes and results are kept. ${closed.admin ? `To reopen the account, contact ${CONTACT.billing}.` : "For questions about your access, contact your school's IT department."}`
          : `You are signed in${email ? ` as ${email}` : ""}. Sign in with the email address your school invited, or contact your school's IT department for access.`}
      </p>
      <div className={s.inline}>
        {closed
          ? closed.admin && (
              <a
                className={GO}
                href={`mailto:${CONTACT.billing}?subject=${encodeURIComponent(closed.name)}`}
              >
                Email billing
              </a>
            )
          : !viewing && (
              <button
                type="button"
                className={GO}
                disabled={leaving}
                onClick={() => signOutTo("/auth/sign-in?redirect_url=/school")}
              >
                {leaving ? "Signing out" : "Use another email"}
              </button>
            )}
        <Link className={QUIET} href={home}>
          Go to my account
        </Link>
      </div>
      {stuck && (
        <p className={s.problem} role="alert">
          That did not go through. Try again.
        </p>
      )}
    </Panel>
  );
}
