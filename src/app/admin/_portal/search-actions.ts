"use server";

// The command bar's search: people (students, parents, tutors, admins), schools and classes by name or
// email. Admin only, checked on the server; the query is validated with Zod.
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { plainName } from "@/lib/marketing/lead-rules";
import { adb, fullName, rows } from "@/lib/admin/portal/db";

export interface Found {
  kind: "person" | "school" | "class";
  id: string;
  title: string;
  detail: string;
  href: string;
}

const input = z.object({ q: z.string().trim().min(1).max(80) });

/** Commas and parentheses would break PostgREST's or() filter; percent and underscore are wildcards. */
function cleanQuery(q: string): string {
  // an apostrophe finds a name however it was once saved: O'Neil or O’Neil ("_" is any one character)
  return plainName(q.replace(/[,()%_*\\]/g, " "))
    .replace(/'/g, "_")
    .trim();
}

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
  const q = cleanQuery(v.data.q);
  if (!q) return { ok: true, found: [] };
  const db = adb();
  const words = q.split(/\s+/).filter(Boolean);
  const like = `%${q}%`;
  const personFilter =
    words.length > 1
      ? `and(first_name.ilike.%${words[0]}%,last_name.ilike.%${words.slice(1).join(" ")}%),email.ilike.${like}`
      : `first_name.ilike.${like},last_name.ilike.${like},email.ilike.${like}`;
  const [people, schools, classes] = await Promise.all([
    rows<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
      role: string;
    }>(db.from("users").select("id, first_name, last_name, email, role").or(personFilter).limit(8)),
    rows<{ id: string; name: string }>(
      db.from("schools").select("id, name").ilike("name", like).limit(4)
    ),
    rows<{ id: string; name: string; status: string }>(
      db.from("cohorts").select("id, name, status").ilike("name", like).limit(4)
    ),
  ]);
  return {
    ok: true,
    found: [
      ...people.map((p) => ({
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
