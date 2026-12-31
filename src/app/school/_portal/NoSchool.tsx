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
  /** The name of their school, when it was closed. */
  closed: string | null;
  home: string;
  viewing: boolean;
}) {
  const { signOutTo, leaving, stuck } = useSignOut();
  const title = closed ? `${closed} is closed on Karman` : "No school on this account";
  return (
    <Panel label={title} className={`${s.hollow} ${s.shut}`}>
      <h1>{title}</h1>
      <p className={s.says}>
        {closed
          ? "Its classes and results are kept. Write to us to open it again."
          : `You're signed in${email ? ` as ${email}` : ""}. Sign in with the email your school invited, or ask your school's admin to add this one.`}
      </p>
      <div className={s.inline}>
        {closed ? (
          <a
            className={GO}
            href={`mailto:${CONTACT.billing}?subject=${encodeURIComponent(closed)}`}
          >
            Write to us
          </a>
        ) : (
          !viewing && (
            <button
              type="button"
              className={GO}
              disabled={leaving}
              onClick={() => signOutTo("/auth/sign-in?redirect_url=/school")}
            >
              {leaving ? "Signing out" : "Use another email"}
            </button>
          )
        )}
        <Link className={QUIET} href={home}>
          Go to my account
        </Link>
      </div>
      {closed && <p className={s.note}>{CONTACT.billing}</p>}
      {stuck && (
        <p className={s.problem} role="alert">
          That did not go through. Try again.
        </p>
      )}
    </Panel>
  );
}
