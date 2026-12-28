// A seat paid in a class that will not run (offer.ts, NOT_RUNNING): from a payment page opened before the
// class was withdrawn, or by a bank payment still on its way. Nothing more is charged
// (installment-schedule.ts) and the family is not welcomed to a class that has no first day. What they are
// offered instead is the founder's to say. Server only.
import { describe, tellFounder } from "./notify";
import type { Reservation } from "./types";

export const tellNotRunning = (r: Reservation, paid: string | null) =>
  tellFounder(
    `ACTION: seat paid for a class that does not run${paid ? `, ${paid}` : ""}, ${r.student_first_name}`,
    [
      `The money came in for ${r.program_id}, which does not run.`,
      "No installments were scheduled and the family got no welcome email.",
      "Write to them: offer another class, or refund the payment in Stripe.",
      "",
      ...describe(r),
    ],
    r.parent_email
  );
