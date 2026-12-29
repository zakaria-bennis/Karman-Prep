// A reserved seat as the database keeps it, and who is reserving (service.ts).

/** The account that is making a reservation. */
export interface Buyer {
  clerkId: string;
  email: string;
}

/** What the seat's student has on their account now; "unknown" when it can't be told to this visitor. */
export type StudentHas = "free" | "pro" | "unknown";

export interface Reservation {
  id: string;
  status: "started" | "paid" | "placed" | "cancelled";
  parent_name: string | null;
  parent_email: string;
  parent_phone: string | null;
  student_first_name: string | null;
  filled_by: "parent" | "student";
  start_score: number | null;
  program_id: string | null;
  payment_option: "full" | "installments" | null;
  claim_token: string;
  details: Record<string, unknown> | null;
  registered_at: string | null;
  paid_at: string | null;
  stripe_customer_id: string | null;
  stripe_checkout_session_id: string | null;
  clerk_user_id: string | null;
  parent_token: string;
  parent_clerk_ids: string[];
}
