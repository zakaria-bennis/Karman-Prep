"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import { SITE_THEMES } from "@/lib/themes/palettes";
const themeSchema = z
  .string()
  .refine((id) => SITE_THEMES.some((theme) => theme.id === id), "Unknown theme");

/** Persist only the caller's cosmetic choice. Never accept a target account or role. */
export async function saveThemePreference(input: string): Promise<void> {
  const id = themeSchema.parse(input);
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  const role = await fetchUserRole(userId);
  if (role !== "student" && role !== "parent" && role !== "tutor") throw new Error("Forbidden");
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, { unsafeMetadata: { karmanTheme: id } });
}

/** The floating switch's light or dark, kept with a student's account too, where the portal's own
 *  switch (Settings, Display) keeps it: one choice, whichever switch made it (founder, 2026-12-05).
 *  Any other account keeps it in the browser only (portal-mode.ts). */
export async function saveModePreference(input: unknown): Promise<void> {
  const dark = z.boolean().parse(input);
  // loaded here, not at the top: the floating switch (a client component) imports this file, and
  // own-student is server-only, so a top-level import would pull it into every client test of it
  const { mergePrefs, ownStudent } = await import("@/lib/portal/own-student");
  const who = await ownStudent();
  if (!who.ok) return;
  await mergePrefs(who.student.id, { theme: dark ? "dark" : "light" });
}
