// The questions asked right after payment (/reserve/welcome). The seat's link is the key to them: whoever pays answers
// first. Once a student's account holds the seat, the answers given stay as they are for anyone but that student.
import { holderErased } from "@/lib/account/erased";
import { untypedAdmin } from "@/lib/school/db";
import { createAdminClient } from "@/lib/supabase/server";
import { describe, tellFounder } from "./notify";
import { rememberOnAccount } from "./remember";
import { registrationSchema } from "./schemas";
import type { Reservation } from "./types";

const TABLE = "seat_reservations";

/** Saves the answers to the paid seat, and sends them on to the founder. `by`: whoever is signed in. */
export async function saveRegistration(
  input: unknown,
  by: string | null
): Promise<{ ok: true; value: null } | { ok: false; error: "invalid" | "server" | "student" }> {
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const a = parsed.data;
  const db = createAdminClient();
  const read = await db.from(TABLE).select("*").eq("claim_token", a.token).maybeSingle();
  // not read: never taken for a seat with no answers yet
  if (read.error) {
    console.error("[reserve] could not read the seat", read.error);
    return { ok: false, error: "server" };
  }
  const before = read.data as Reservation | null;
  if (!before) return { ok: false, error: "invalid" };
  const student = before.clerk_user_id;
  try {
    if (await holderErased(untypedAdmin(), student)) return { ok: false, error: "invalid" };
  } catch (e) {
    console.error("[reserve] could not read the seat's student", e);
    return { ok: false, error: "server" };
  }
  const theirs = !!student && by === student;
  if (student && !theirs && before.registered_at) return { ok: false, error: "student" };
  const now = new Date().toISOString();
  const change = db
    .from(TABLE)
    .update({
      start_score: a.startScore ? Number(a.startScore) : null,
      details: {
        ...before.details,
        goalScore: Number(a.goalScore),
        hardest: a.hardest,
        times: a.times,
        note: a.note,
      },
      registered_at: now,
      updated_at: now,
    })
    .eq("claim_token", a.token)
    .in("status", ["paid", "placed"]);
  // as it was read: an account that took the seat meanwhile, or answers that came first, are not written over
  const held = student ? change.eq("clerk_user_id", student) : change.is("clerk_user_id", null);
  const { data, error } = await (student && !theirs ? held.is("registered_at", null) : held)
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[reserve] could not save the registration", error);
    return { ok: false, error: "server" };
  }
  if (!data) return { ok: false, error: "invalid" };
  const r = data as Reservation;
  // the student's account learns them too
  if (student) await rememberOnAccount(r, student);
  await tellFounder(
    `Registered: ${r.student_first_name ?? r.parent_email}`,
    [
      "The family answered the questions that get the student started.",
      "",
      ...describe(r),
      `Goal score: ${a.goalScore}`,
      `Hardest right now: ${a.hardest}`,
      `Can make classes: ${a.times.join(", ")}`,
      a.note ? `Note: ${a.note}` : "",
    ].filter((l, i) => l !== "" || i === 1),
    r.parent_email
  );
  return { ok: true, value: null };
}
