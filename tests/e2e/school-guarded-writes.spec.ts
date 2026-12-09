// ============================================================
// E2E (database only): the two guarded school writes of
// supabase/migrations/20261209150000_school_guarded_writes.sql, run on the
// E2E job's own Supabase stack (supabase start applies every migration;
// seed:dev adds the dev_seed_ accounts).
//
//   claim_school_nudges         two claims at once for one student: one wins
//   close_school_class_if_empty a class with a student stays open; an empty
//                               one closes; another school's class is
//                               not found
//   both                        refused to the anon key
//
// It makes its own test school and deletes it at the end (its nudges, classes
// and seats go with it). It runs only against a local stack (127.0.0.1 or
// localhost), so it can never write to the live database.
// ============================================================

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(URL);

const CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const joinCode = () =>
  Array.from({ length: 6 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join("");

test.describe("school guarded writes", () => {
  test.skip(!LOCAL || !SERVICE, "runs only on the E2E job's local Supabase stack");

  test("one nudge per student at a time, and a class closes only when empty", async () => {
    const db = createClient(URL, SERVICE, { auth: { persistSession: false } });
    const idOf = async (clerkId: string) => {
      const { data, error } = await db.from("users").select("id").eq("clerk_id", clerkId).single();
      expect(error).toBeNull();
      return data!.id as string;
    };
    const sender = await idOf("dev_seed_tutor");
    const student = await idOf("dev_seed_student_mid");

    const { data: school, error: schoolError } = await db
      .from("schools")
      .insert({ name: "E2E Guarded School", free_until: "2099-08-31" })
      .select("id")
      .single();
    expect(schoolError).toBeNull();
    const schoolId = school!.id as string;
    try {
      const { data: cls, error: classError } = await db
        .from("school_classes")
        .insert({ school_id: schoolId, name: "E2E class", join_code: joinCode() })
        .select("id")
        .single();
      expect(classError).toBeNull();
      const classId = cls!.id as string;

      // ── two nudges at once: the lock lets one through ──
      const args = {
        p_school_id: schoolId,
        p_class_id: classId,
        p_assignment_id: null,
        p_sender_id: sender,
        p_student_ids: [student],
      };
      const [a, b] = await Promise.all([
        db.rpc("claim_school_nudges", args),
        db.rpc("claim_school_nudges", args),
      ]);
      expect(a.error).toBeNull();
      expect(b.error).toBeNull();
      expect((a.data ?? []).length + (b.data ?? []).length).toBe(1);
      const again = await db.rpc("claim_school_nudges", args);
      expect(again.data).toEqual([]);
      const { count } = await db
        .from("school_nudges")
        .select("id", { count: "exact", head: true })
        .eq("school_id", schoolId);
      expect(count).toBe(1);

      // ── closing: refused with a student in it, closed once empty ──
      const { data: seat, error: seatError } = await db
        .from("school_seats")
        .insert({ school_id: schoolId, class_id: classId, student_user_id: student })
        .select("id")
        .single();
      expect(seatError).toBeNull();
      const close = (school: string) =>
        db.rpc("close_school_class_if_empty", { p_school_id: school, p_class_id: classId });
      expect((await close(schoolId)).data).toBe("has_students");
      await db
        .from("school_seats")
        .update({ removed_at: new Date().toISOString(), removed_by_user_id: sender })
        .eq("id", seat!.id);
      // another school's id never closes this class
      expect((await close("00000000-0000-4000-8000-000000000000")).data).toBe("not_found");
      expect((await close(schoolId)).data).toBe("closed");
      expect((await close(schoolId)).data).toBe("not_found");

      // ── nobody but the server may call them ──
      if (ANON) {
        const anon = createClient(URL, ANON, { auth: { persistSession: false } });
        expect((await anon.rpc("claim_school_nudges", args)).error).not.toBeNull();
        expect(
          (
            await anon.rpc("close_school_class_if_empty", {
              p_school_id: schoolId,
              p_class_id: classId,
            })
          ).error
        ).not.toBeNull();
      }
    } finally {
      await db.from("schools").delete().eq("id", schoolId);
    }
  });
});
