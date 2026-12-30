"use server";
/*
 * The "You" part of Settings on the parent, tutor, school and admin accounts: read and save the signed-in
 * person's own name. While an admin only looks at someone's account it can be read, never changed.
 */
import { revalidatePath } from "next/cache";
import { viewedStudent, type Failure, type Student } from "@/lib/portal/own-student";
import { emptySchema } from "@/lib/portal/settings-schemas";
import { resolveEffectiveRole } from "@/lib/supabase/queries/admin";
import { readName, saveName, type SavedName } from "./you";

export type YouData = { first: string; last: string; email: string; readOnly: boolean };

/** An admin looking at a portal, someone's own or a sample one: the You there is not theirs to change. */
async function looking(who: { student: Student; previewing: boolean }): Promise<boolean> {
  if (who.previewing) return true;
  return (
    who.student.role === "admin" && (await resolveEffectiveRole(who.student.clerkId)) !== "admin"
  );
}

export async function actionYou(input: unknown): Promise<{ ok: true; you: YouData } | Failure> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await viewedStudent();
  if (!who.ok) return who;
  const { firstName, lastName, email } = who.student;
  return {
    ok: true,
    you: {
      first: firstName ?? "",
      last: lastName ?? "",
      email: email ?? "",
      readOnly: await looking(who),
    },
  };
}

export async function actionSaveYourName(input: unknown): Promise<SavedName | Failure> {
  const name = readName(input);
  if (!name.ok) return name;
  const who = await viewedStudent();
  if (!who.ok) return who;
  if (await looking(who))
    return { ok: false, error: "You're viewing as someone else, so nothing can be changed." };
  const saved = await saveName(who.student, name);
  if (saved.ok) revalidatePath("/", "layout");
  return saved;
}
