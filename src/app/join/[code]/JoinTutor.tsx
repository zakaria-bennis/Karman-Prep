// What a tutor's link asks a signed-in student: whose group it is, what that tutor will see, and Join.
import Link from "next/link";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import { kit } from "@/components/portal-kit/kit";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { joinTutorAction } from "./actions";

export function JoinTutor({ tutorName, code }: { tutorName: string; code: string }) {
  return (
    <JoinFrame title={`${tutorName} invited you`}>
      <p>Join their group? You get Pro for free while you&rsquo;re in it.</p>
      <p className={frame.meta}>
        They will see your practice, your answers and your scores, and can give you homework. Only
        join if this is your tutor.
      </p>
      <p className={frame.meta}>You can leave any time in Settings.</p>
      <div className={frame.actions}>
        <form action={joinTutorAction}>
          <input type="hidden" name="code" value={code} />
          <button type="submit" className={kit.go}>
            Join
          </button>
        </form>
        {/* never fetched ahead: for a new account that is "who is this for?", and Join opened it from there */}
        <Link href="/dashboard/student" prefetch={false} className={kit.quiet}>
          Not now
        </Link>
      </div>
    </JoinFrame>
  );
}
