"use client";
// Takes an assignment off the class's Homework, after one more press to be sure.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelAssignment } from "../actions";
import { useAct } from "./useAct";
import s from "./school.module.css";

export function TakeOff({ assignmentId }: { assignmentId: string }) {
  const { run, pending } = useAct();
  const router = useRouter();
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className={s.inline}>
      <button
        type="button"
        className={s.quiet}
        data-tone="danger"
        disabled={pending}
        onClick={() =>
          run(
            () => cancelAssignment({ assignmentId }),
            (r) => r.ok && router.push("/school/homework")
          )
        }
      >
        {pending ? "Taking it off" : "Yes, take it off"}
      </button>
      <button type="button" className={s.quiet} onClick={() => setSure(false)}>
        Keep it
      </button>
    </span>
  ) : (
    <button type="button" className={s.quiet} data-tone="danger" onClick={() => setSure(true)}>
      Take off Homework
    </button>
  );
}
