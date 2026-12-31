"use client";

// What a failed job or a failed email opens to, on Today: an email can be sent again, and either is taken off the list.
import Link from "next/link";
import { kit } from "@/components/portal-kit/kit";
import { op } from "../_portal/opens";
import { Problem, useSettle, type Done, type Of } from "./settle";

export function BrokenBody({ need, onGone }: { need: Of<"broken">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      <p className={op.quote} data-clamp>
        {need.said}
      </p>
      <div className={op.buttons}>
        {need.emailId && (
          <button
            type="button"
            className={kit.go}
            disabled={busy !== null}
            aria-busy={busy === "send-again" || undefined}
            onClick={() => settle({ do: "send-again", emailId: need.emailId }, "Sent.")}
          >
            Send again
          </button>
        )}
        <button
          type="button"
          className={need.emailId ? kit.quiet : kit.go}
          disabled={busy !== null}
          aria-busy={busy === "done" || undefined}
          onClick={() => settle({ do: "done" }, "Taken off the list.", true)}
        >
          Done
        </button>
        <Link className={kit.quiet} href={need.page}>
          {need.pageWord ?? (need.page.endsWith("#jobs") ? "Every job" : "Everything that failed")}
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}
