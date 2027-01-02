"use server";

// The command bar's search: people (students, parents, tutors, admins), leads with no account, applicants to teach,
// schools, classes and workshops by name or email. Admin only, checked on the server; the query is validated with Zod.
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { emailKey } from "@/lib/admin/crm/model";
import { filterIn, nameFilter, namePattern, nameWords } from "@/lib/admin/find-name";
import { NOT_ERASED } from "@/lib/account/erased";
import { adb, fullName } from "@/lib/admin/portal/db";
import { listClasses } from "@/lib/admin/portal/classes";
import { day } from "@/lib/admin/portal/needs-read";
import { openSchoolRoles, schoolWord } from "@/lib/admin/portal/school-staff";
import { leadWords } from "@/lib/admin/portal/today";
import { STATUS_WORD, type ApplyStatus } from "@/lib/apply/rules";

export interface Found {
  kind: "person" | "lead" | "applicant" | "school" | "class" | "workshop";
  id: string;
  title: string;
  detail: string;
  href: string;
}

/** How many people show; one more is read, to know that there are more. */
const PEOPLE = 8;
const FEW = 4;

const input = z.object({ q: z.string().trim().min(1).max(80) });

export async function findEverything(
  raw: unknown
): Promise<{ ok: true; found: Found[]; more?: boolean } | { ok: false; error: string }> {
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
  // every word is somewhere in the name or the email, in any order, as on the People page
  let people = db
    .from("users")
    .select("id, first_name, last_name, email, role")
    .not(...NOT_ERASED);
  let leads = db.from("marketing_leads").select("id, email, name, source");
  let applied = db.from("tutor_applications").select("id, name, email, status");
  for (const w of words) {
    people = people.or(nameFilter(w));
    leads = leads.or(filterIn(["name", "email"], w));
    applied = applied.or(filterIn(["name", "email"], w));
  }
  // a school, a class or a workshop: every word too, so a comma left out finds it all the same
  let schoolsNamed = db.from("schools").select("id, name");
  let classesNamed = db.from("cohorts").select("id, name, status");
  let workshopsNamed = db.from("live_events").select("id, title, starts_at").eq("kind", "workshop");
  for (const w of words.map(namePattern)) {
    schoolsNamed = schoolsNamed.filter("name", "imatch", w);
    classesNamed = classesNamed.filter("name", "imatch", w);
    workshopsNamed = workshopsNamed.filter("title", "imatch", w);
  }
  let down = false;
  const got = async <T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> => {
    const { data, error } = await query;
    if (error) down = true;
    return (data as T[] | null) ?? [];
  };
  const [read, asked, applicants, schools, classes, workshops] = await Promise.all([
    got<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
      role: string;
    }>(people.limit(PEOPLE + 1)),
    // one email can be several rows, one for each form it was typed in
    got<{ id: string; email: string; name: string | null; source: string }>(
      leads.order("created_at", { ascending: false }).limit(FEW * 3)
    ),
    got<{ id: string; name: string; email: string; status: ApplyStatus }>(
      applied.order("created_at", { ascending: false }).limit(FEW)
    ),
    got<{ id: string; name: string }>(schoolsNamed.limit(FEW)),
    got<{ id: string; name: string; status: string }>(classesNamed.limit(FEW)),
    got<{ id: string; title: string; starts_at: string }>(
      workshopsNamed.order("starts_at", { ascending: false }).limit(FEW)
    ),
  ]);
  // "nothing by that name" is only said when every list was read
  const any = [read, asked, applicants, schools, classes, workshops].some((list) => list.length);
  if (down && !any) return { ok: false, error: "This didn't load." };
  const persons = read.slice(0, PEOPLE);
  // the first of each email that no person above has
  const shown = new Set(read.map((p) => emailKey(p.email)));
  const contacts = asked
    .filter((l) => {
      const key = emailKey(l.email);
      return !shown.has(key) && shown.add(key);
    })
    .slice(0, FEW);
  const tutors = persons.filter((p) => p.role === "tutor").map((p) => p.id);
  const alike = new Set(classes.map((c) => c.name)).size < classes.length;
  const [staff, labels] = await Promise.all([
    tutors.length ? openSchoolRoles(tutors).catch(() => null) : null,
    alike ? listClasses().catch(() => []) : [],
  ]);
  const label = new Map(labels.map((c) => [c.id, c.label]));
  return {
    ok: true,
    more: read.length > PEOPLE,
    found: [
      ...persons.map((p) => ({
        kind: "person" as const,
        id: p.id,
        title: fullName(p),
        detail: [calledFor(staff?.get(p.id), p.role), p.email].filter(Boolean).join(", "),
        href: `/admin/people/${p.id}`,
      })),
      ...contacts.map((l) => ({
        kind: "lead" as const,
        id: l.id,
        title: l.name || l.email,
        detail: [leadWords(l.source), l.name ? l.email : null].filter(Boolean).join(", "),
        href: `/admin/crm/l-${l.id}`,
      })),
      ...applicants.map((a) => ({
        kind: "applicant" as const,
        id: a.id,
        title: a.name,
        detail: `Applied to teach, ${STATUS_WORD[a.status].toLowerCase()}, ${a.email}`,
        href: `/admin/applications/${a.id}`,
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
        title: label.get(c.id) ?? c.name,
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

const calledFor = (atSchool: string | undefined, role: string) =>
  atSchool ? schoolWord(atSchool) : roleWord(role);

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
