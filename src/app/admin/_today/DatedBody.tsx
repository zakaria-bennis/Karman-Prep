"use client";

// The rows of what comes due on a day (lib/admin/portal/needs-dates.ts).
import Link from "next/link";
import { kit } from "@/components/portal-kit/kit";
import op from "../_portal/opens.module.css";
import { Facts } from "./Facts";
import { Reach } from "./Reach";
import { Problem, useSettle, type Done, type Of } from "./settle";

export function TermBody({ need, onGone }: { need: Of<"term">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      <Facts facts={need.facts}>
        <Reach email={need.email} />
      </Facts>
      <div className={op.buttons}>
        <Link className={kit.go} href={need.page}>
          Open Schools
        </Link>
        {need.email && (
          <a className={kit.quiet} href={`mailto:${need.email}`}>
            Write to them
          </a>
        )}
        <button
          type="button"
          className={kit.quiet}
          aria-busy={busy === "done" || undefined}
          onClick={() => settle({ do: "done" }, "Taken off the list.", true)}
        >
          Done
        </button>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

export function TaskBody({ need, onGone }: { need: Of<"task">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      <Facts facts={need.facts}>
        <Reach email={need.email} />
      </Facts>
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          aria-busy={busy === "task" || undefined}
          onClick={() =>
            settle({ do: "task", key: need.contactKey, taskId: need.taskId }, "Followed up.")
          }
        >
          Done
        </button>
        <Link className={kit.quiet} href={need.page}>
          Their card
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}

export function RenewalBody({ need, onGone }: { need: Of<"renewal">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  return (
    <>
      <p className={op.quote}>{need.said}</p>
      <Facts facts={need.facts} />
      <div className={op.buttons}>
        {need.stripe && (
          <a className={kit.go} href={need.stripe} target="_blank" rel="noreferrer">
            Open in Stripe
          </a>
        )}
        <button
          type="button"
          className={kit.quiet}
          aria-busy={busy === "done" || undefined}
          onClick={() => settle({ do: "done" }, "Taken off the list.", true)}
        >
          I moved it
        </button>
        <Link className={kit.quiet} href={`/admin/people/${need.person}`}>
          Their page
        </Link>
      </div>
      <Problem>{problem}</Problem>
    </>
  );
}
