"use client";

// A session whose tutor never came, or one Zoom's record leaves unclear (src/lib/attendance/decide.ts): he says
// what became of it. Until then nobody is charged or paid.
import { kit } from "@/components/portal-kit/kit";
import op from "../_portal/opens.module.css";
import { useSure, type Question } from "../_portal/sure";
import { Facts } from "./Facts";
import { Problem, useSettle, type Done, type Of } from "./settle";

export function SessionBody({ need, onGone }: { need: Of<"session">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const { sure, sheet } = useSure();
  const say = (as: "held" | "missed" | "not_held", told: string, ask: Question) => async () => {
    // an hour is used or a tutor goes unpaid by it; a class has neither
    if (!need.isClass && !(await sure(ask))) return;
    settle({ do: "decide-session", bookingId: need.bookingId, as }, told);
  };
  const back = {
    word: need.isClass ? "Done" : "Give the hour back",
    press: say(
      "not_held",
      need.isClass ? "Done." : `${need.student} keeps the hour. The tutor isn't paid.`,
      {
        title: `Give ${need.student} the hour back?`,
        say: "The tutor isn't paid for it.",
        yes: "Give it back",
      }
    ),
  };
  const others = [
    {
      word: "It was held",
      press: say(
        "held",
        "Held. The hour is used, and the tutor is paid once their status is out.",
        {
          title: `Count ${need.student}'s session as held?`,
          say: "The hour is used, and the tutor is paid once their status is out.",
          yes: "Count it",
        }
      ),
    },
    {
      word: `${need.student} missed it`,
      press: say("missed", "Missed. The hour is used, and the tutor is paid in full.", {
        title: `Count it as missed by ${need.student}?`,
        say: "The hour is used, and the tutor is paid in full.",
        yes: "Count it",
      }),
    },
  ];
  const all = need.isClass ? [back] : need.noTutor ? [back, others[0]] : [...others, back];
  return (
    <>
      <Facts facts={need.facts} />
      <div className={op.buttons}>
        {all.map((b, i) => (
          <button
            key={b.word}
            type="button"
            className={i === 0 ? kit.go : kit.quiet}
            disabled={busy !== null}
            onClick={b.press}
          >
            {b.word}
          </button>
        ))}
      </div>
      {sheet}
      <Problem>{problem}</Problem>
    </>
  );
}
