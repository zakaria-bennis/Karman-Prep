// ============================================================
// E2E (database only): the three guarded school writes of
// supabase/migrations/20261209150000_school_guarded_writes.sql, run on the
// E2E job's own Supabase stack (supabase start applies every migration;
// seed:dev adds the dev_seed_ accounts). This is the proof that the function
// bodies run on a real Postgres.
//
//   claim_school_nudges          two claims at once: one row; a nudge 21 hours
//                                old does not block, one 19 hours old does; a
//                                student with no active seat is never claimed
//   close_school_class_if_empty  a class with a student stays open; another
//                                school's id is not_found; an empty one closes
//   seat_student_in_open_class   seats once ('seated', then 'already'), never
//                                in a closed class ('closed')
//   all three                    refused to the anon key
//
// It makes its own test school and deletes it at the end (nudges, classes and
// seats go with it). It runs only against a local stack (127.0.0.1 or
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
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

test.describe("school guarded writes", () => {
  test.skip(!LOCAL || !SERVICE, "runs only on the E2E job's local Supabase stack");

  test("nudges once at a time, closes only when empty, seats only while open", async () => {
    const db = createClient(URL, SERVICE, { auth: { persistSession: false } });
    const idOf = async (clerkId: string) => {
      const { data, error } = await db.from("users").select("id").eq("clerk_id", clerkId).single();
      expect(error).toBeNull();
      return data!.id as string;
    };
    const sender = await idOf("dev_seed_tutor");
    const mid = await idOf("dev_seed_student_mid");
    const stuck = await idOf("dev_seed_student_stuck");
    const fresh = await idOf("dev_seed_student_fresh");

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

      // ── seats, through the guarded function ──
      const seat = (student: string) =>
        db.rpc("seat_student_in_open_class", { p_class_id: classId, p_student_id: student });
      expect((await seat(mid)).data).toBe("seated");
      expect((await seat(mid)).data).toBe("already");
      expect((await seat(stuck)).data).toBe("seated");

      // ── two nudges at once for one student: one row ──
      const nudge = (students: string[]) =>
        db.rpc("claim_school_nudges", {
          p_school_id: schoolId,
          p_class_id: classId,
          p_assignment_id: null,
          p_sender_id: sender,
          p_student_ids: students,
        });
      const [a, b] = await Promise.all([nudge([mid]), nudge([mid])]);
      expect(a.error).toBeNull();
      expect(b.error).toBeNull();
      expect((a.data ?? []).length + (b.data ?? []).length).toBe(1);
      expect((await nudge([mid])).data).toEqual([]);

      // ── the 20-hour gap: 21 hours ago does not block, 19 hours ago does ──
      await db.from("school_nudges").insert({
        school_id: schoolId,
        class_id: classId,
        student_user_id: stuck,
        sent_by_user_id: sender,
        created_at: hoursAgo(21),
      });
      const late = await nudge([stuck]);
      expect((late.data ?? []).map((r: { student_user_id: string }) => r.student_user_id)).toEqual([
        stuck,
      ]);
      await db
        .from("school_nudges")
        .delete()
        .eq("student_user_id", stuck)
        .eq("school_id", schoolId);
      await db.from("school_nudges").insert({
        school_id: schoolId,
        class_id: classId,
        student_user_id: stuck,
        sent_by_user_id: sender,
        created_at: hoursAgo(19),
      });
      expect((await nudge([stuck])).data).toEqual([]);

      // ── a student with no seat in the class is never claimed, whatever the caller sends ──
      expect((await nudge([fresh])).data).toEqual([]);

      // ── closing: refused with students in it, closed once empty ──
      const close = (school: string) =>
        db.rpc("close_school_class_if_empty", { p_school_id: school, p_class_id: classId });
      expect((await close(schoolId)).data).toBe("has_students");
      await db
        .from("school_seats")
        .update({ removed_at: new Date().toISOString(), removed_by_user_id: sender })
        .eq("class_id", classId);
      expect((await close("00000000-0000-4000-8000-000000000000")).data).toBe("not_found");
      expect((await close(schoolId)).data).toBe("closed");
      expect((await close(schoolId)).data).toBe("not_found");

      // ── a closed class seats no one ──
      expect((await seat(fresh)).data).toBe("closed");
      const { count } = await db
        .from("school_seats")
        .select("id", { count: "exact", head: true })
        .eq("class_id", classId)
        .is("removed_at", null);
      expect(count).toBe(0);

      // ── nobody but the server may call them ──
      if (ANON) {
        const anon = createClient(URL, ANON, { auth: { persistSession: false } });
        const args = { p_school_id: schoolId, p_class_id: classId };
        expect(
          (
            await anon.rpc("claim_school_nudges", {
              ...args,
              p_assignment_id: null,
              p_sender_id: sender,
              p_student_ids: [mid],
            })
          ).error
        ).not.toBeNull();
        expect((await anon.rpc("close_school_class_if_empty", args)).error).not.toBeNull();
        expect(
          (await anon.rpc("seat_student_in_open_class", { p_class_id: classId, p_student_id: mid }))
            .error
        ).not.toBeNull();
      }
    } finally {
      await db.from("schools").delete().eq("id", schoolId);
    }
  });
});
