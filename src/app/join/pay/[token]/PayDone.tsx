"use client";

// Back from Stripe: the plan is on. One thing to do next, follow the student's work, and the way to the
// card and cancelling for a parent who never makes an account.
import { useActionState } from "react";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { kit } from "@/components/portal-kit/kit";
import { followAction, openCardAction } from "./actions";
import styles from "./pay.module.css";

export default function PayDone({
  token,
  paid,
  name,
  signedIn,
}: {
  token: string;
  paid: string;
  name: string;
  signedIn: boolean;
}) {
  const [problem, openCard, busy] = useActionState(openCardAction, null);
  const keys = (
    <>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="paid" value={paid} />
    </>
  );
  return (
    <JoinFrame title={`${name} has Pro`}>
      <p>
        {signedIn
          ? `Follow ${name}'s practice, scores and exams from your own portal. ${name} says yes first.`
          : `Make a parent account to follow ${name}'s practice, scores and exams. ${name} says yes first.`}
      </p>
      <div className={frame.actions}>
        <form action={followAction}>
          {keys}
          <button type="submit" className={kit.go}>
            Follow {name}
          </button>
        </form>
        <form action={openCard}>
          {keys}
          <button type="submit" className={kit.quiet} aria-busy={busy || undefined} disabled={busy}>
            Card and cancelling
          </button>
        </form>
      </div>
      {problem && (
        <p className={styles.problem} role="alert">
          {problem.say}
        </p>
      )}
    </JoinFrame>
  );
}
