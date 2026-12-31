import "server-only";
/*
 * A student sends the seat they chose to the parent whose email they gave (founder, 2026-12-30). The email carries the
 * seat's own parent link, which opens the payment without an account. The student is never shown that link: it
 * is the parent's.
 */
import { MARCH_PROGRAM as MP, formatPrice } from "@/lib/marketing/offer";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { seatToPay } from "@/lib/mail/seat";
import { sendMail } from "@/lib/mail/send";
import { createAdminClient } from "@/lib/supabase/server";
import { appUrl } from "./notify";
import { seatPayPath } from "./pay-path";
import { allPrograms } from "./programs";
import type { Reservation } from "./types";

export async function sendSeatToParent(reservationId: string, clerkId: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("seat_reservations")
    .select("*")
    .eq("id", reservationId)
    .eq("details->>buyer", clerkId)
    .eq("filled_by", "student")
    .eq("status", "started")
    .maybeSingle();
  if (error) throw new Error(`the seat could not be read: ${error.message}`);
  const seat = data as Reservation | null;
  if (!seat?.parent_email || !seat.payment_option) return false;
  const deposit = seat.payment_option === "installments";
  const sat = allPrograms().find((p) => p.id === seat.program_id)?.sat;
  const W = RESERVE.payPage;
  return sendMail(
    seat.parent_email,
    seatToPay({
      student: seat.student_first_name ?? "Your student",
      what: sat ? W.what.replace("{sat}", sat) : W.whatOpen,
      amount: formatPrice(deposit ? MP.depositAmount : MP.price),
      later: deposit
        ? `${MP.installments.count} payments of ${formatPrice(MP.installments.amount)}`
        : null,
      url: `${appUrl()}${seatPayPath(seat.id, { parentToken: seat.parent_token })}`,
    })
  );
}
