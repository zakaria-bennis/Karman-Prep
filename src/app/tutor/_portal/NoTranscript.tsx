"use client";

// Over a status with no transcript behind it: why, how to put it right, and that it leaves out what was taught.
import kit from "@/components/portal-kit/kit.module.css";
import { NO_TRANSCRIPT, type NoTranscript as Why } from "@/lib/tutor-portal/no-transcript";
import st from "./statuses.module.css";

export function NoTranscript({ why }: { why: Why }) {
  const { says, fix } = NO_TRANSCRIPT[why];
  return (
    <div className={st.why} role="status">
      <p>
        <b>{says}</b>{" "}
        {why === "soon"
          ? "When it comes, the status says what you taught."
          : why === "unwritten" || why === "limit"
            ? "Read this one closely before you send it."
            : "So this leaves out what you taught. Add a line if you like."}
      </p>
      {fix && (
        <a className={kit.quiet} href="/tutor?page=account">
          {fix}
        </a>
      )}
    </div>
  );
}
