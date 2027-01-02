"use client";

// A tutor asks to move a session (src/lib/bookings/move-asks.ts): moved to the time they suggest, or left
// where it is.
import { kit } from "@/components/portal-kit/kit";
import op from "../_portal/opens.module.css";
import { useSure } from "../_portal/sure";
import { Facts } from "./Facts";
import { Problem, useSettle, type Done, type Of } from "./settle";

export function MoveBody({ need, onGone }: { need: Of<"move">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const { sure, sheet } = useSure();
  const fact = new Map(need.facts);
  return (
    <>
      <Facts facts={need.facts} />
      <div className={op.buttons}>
        <button
          type="button"
          className={kit.go}
          disabled={busy !== null}
          aria-busy={busy === "move-session" || undefined}
          onClick={async () => {
            const yes = await sure({
              title: `Move ${fact.get("Student") ?? "the student"}'s session?`,
              say: `It goes to ${fact.get("They suggest") ?? "the time they suggest"}. The family gets an email.`,
              yes: "Move it",
            });
            if (yes)
              settle(
                { do: "move-session", askId: need.askId, to: need.to },
                "Moved. The family gets an email."
              );
          }}
        >
          Move it
        </button>
        <button
          type="button"
          className={kit.quiet}
          disabled={busy !== null}
          aria-busy={busy === "keep-session" || undefined}
          onClick={() =>
            settle(
              { do: "keep-session", askId: need.askId },
              "Left where it is. The tutor sees that on their Schedule."
            )
          }
        >
          Leave it where it is
        </button>
      </div>
      {sheet}
      <Problem>{problem}</Problem>
    </>
  );
}
