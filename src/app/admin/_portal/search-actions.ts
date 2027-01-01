"use server";

// The command bar's search: people (students, parents, tutors, admins), schools, classes and workshops by name
// or email. Admin only, checked on the server; the query is validated with Zod.
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { nameFilter, namePattern, nameWords } from "@/lib/admin/find-name";
import { NOT_ERASED } from "@/lib/account/erased";
import { adb, fullName, rows } from "@/lib/admin/portal/db";
import { day } from "@/lib/admin/portal/needs-read";

export interface Found {
  kind: "person" | "school" | "class" | "workshop";
  id: string;
  title: string;
  detail: string;
  href: string;
}

const input = z.object({ q: z.string().trim().min(1).max(80) });

export async function findEverything(
  raw: unknown
): Promise<{ ok: true; found: Found[] } | { ok: false; error: string }> {
  const v = input.safeParse(raw);
  if (!v.success) return { ok: true, found: [] };
  try {
    await requireAdmin();
  } catch (err) {
    if (err instanceof AdminRequiredError) return { ok: false, error: "Only admins can search." };
    throw err;
  }
  const words = nameWords(v.data.q);
  if (!words.length) return { ok: true, found: [] };
  const db = adb();
  const called = namePattern(words.join(" "));
  // every word is somewhere in the name or the email, in any order, as on the People page
  let people = db
    .from("users")
    .select("id, first_name, last_name, email, role")
    .not(...NOT_ERASED);
  for (const w of words) people = people.or(nameFilter(w));
  const [persons, schools, classes, workshops] = await Promise.all([
    rows<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
      role: string;
    }>(people.limit(8)),
    rows<{ id: string; name: string }>(
      db.from("schools").select("id, name").filter("name", "imatch", called).limit(4)
    ),
    rows<{ id: string; name: string; status: string }>(
      db.from("cohorts").select("id, name, status").filter("name", "imatch", called).limit(4)
    ),
    rows<{ id: string; title: string; starts_at: string }>(
      db
        .from("live_events")
        .select("id, title, starts_at")
        .eq("kind", "workshop")
        .filter("title", "imatch", called)
        .order("starts_at", { ascending: false })
        .limit(4)
    ),
  ]);
  return {
    ok: true,
    found: [
      ...persons.map((p) => ({
        kind: "person" as const,
        id: p.id,
        title: fullName(p),
        detail: [roleWord(p.role), p.email].filter(Boolean).join(", "),
        href: `/admin/people/${p.id}`,
      })),
      ...schools.map((s) => ({
        kind: "school" as const,
        id: s.id,
        title: s.name,
        detail: "School",
        href: `/admin/schools?school=${s.id}`,
      })),
      ...classes.map((c) => ({
        kind: "class" as const,
        id: c.id,
        title: c.name,
        detail: c.status === "active" ? "Class" : `Class, ${c.status}`,
        href: `/admin/cohorts/${c.id}`,
      })),
      ...workshops.map((w) => ({
        kind: "workshop" as const,
        id: w.id,
        title: w.title,
        detail: `Workshop, ${day(w.starts_at)}`,
        href: "/admin/workshops",
      })),
    ],
  };
}

function roleWord(role: string): string {
  return (
    {
      student: "Student",
      parent: "Parent",
      tutor: "Tutor",
      admin: "Admin",
      affiliate_tutor: "Affiliate tutor",
    }[role] ?? role
  );
}
