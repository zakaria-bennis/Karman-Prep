"use client";

// A session whose tutor never came, or one Zoom's record leaves unclear (src/lib/attendance/decide.ts): he says
// what became of it. Until then nobody is charged or paid.
import { kit } from "@/components/portal-kit/kit";
import { op } from "../_portal/opens";
import { Facts } from "./Facts";
import { Problem, useSettle, type Done, type Of } from "./settle";

export function SessionBody({ need, onGone }: { need: Of<"session">; onGone: Done }) {
  const { busy, problem, settle } = useSettle(need, onGone);
  const say = (as: "held" | "missed" | "not_held", told: string) => () =>
    settle({ do: "decide-session", bookingId: need.bookingId, as }, told);
  const back = {
    word: need.isClass ? "Done" : "Give the hour back",
    press: say(
      "not_held",
      need.isClass ? "Done." : `${need.student} keeps the hour. The tutor isn't paid.`
    ),
  };
  const others = [
    {
      word: "It was held",
      press: say("held", "Held. The hour is used, and the tutor is paid once their status is out."),
    },
    {
      word: `${need.student} missed it`,
      press: say("missed", "Missed. The hour is used, and the tutor is paid in full."),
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
      <Problem>{problem}</Problem>
    </>
  );
}
