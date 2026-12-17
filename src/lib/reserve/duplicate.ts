// A second checkout paid for a cohort seat another checkout already paid (two payment pages open at
// once): the money is in twice. The founder is told to refund the second one, by email and in
// Sentry, so a failed email never hides a double charge. Nothing else is made from it: no second
// installment schedule (settleReservation answers "duplicate"). Server only.
import * as Sentry from "@sentry/nextjs";
import { formatPrice } from "@/lib/marketing/offer";
import { later, tellFounder } from "./notify";

export async function tellDuplicatePayment(seat: {
  reservationId: string;
  studentFirstName: string | null;
  paidBy: string;
  refund: { id: string; amount_total?: number | null };
}) {
  const { reservationId, paidBy, refund } = seat;
  Sentry.captureMessage("cohort seat paid twice", {
    level: "error",
    tags: { area: "reserve" },
    extra: { reservationId, paidBy, refund: refund.id },
  });
  const amount = refund.amount_total != null ? ` (${formatPrice(refund.amount_total / 100)})` : "";
  await later(() =>
    tellFounder(
      `REFUND: a second payment for ${seat.studentFirstName ?? "a student"}'s cohort seat`,
      [
        "The same seat was paid twice, from two payment pages. Refund the second payment in Stripe.",
        `Seat paid by checkout ${paidBy}.`,
        `Refund checkout ${refund.id}${amount}.`,
        "No installment plan was made for the second payment.",
      ]
    )
  );
}
