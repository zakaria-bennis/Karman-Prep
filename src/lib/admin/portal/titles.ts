import "server-only";
/*
 * What a page about one person or thing is called in the browser's tab: its name first, and "Karman admin" after it
 * (the layout's template). Nothing is read for anyone but an admin, and a name that cannot be read leaves the plain
 * word.
 */
import type { Metadata } from "next";
import { adb, fullName } from "./db";
import { adminPage } from "./guard";

export async function titled(
  word: string,
  name: () => Promise<string | null | undefined>
): Promise<Metadata> {
  await adminPage();
  return { title: (await name().catch(() => null))?.trim() || word };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Someone's name, or their email; null when there is no such account. */
export async function personName(id: string): Promise<string | null> {
  if (!UUID.test(id)) return null;
  const { data } = await adb()
    .from("users")
    .select("first_name, last_name, email")
    .eq("id", id)
    .maybeSingle<Parameters<typeof fullName>[0] & object>();
  return data ? fullName(data) : null;
}

/** The name of a class or a school. */
export async function nameIn(table: "cohorts" | "schools", id: string): Promise<string | null> {
  if (!UUID.test(id)) return null;
  const { data } = await adb()
    .from(table)
    .select("name")
    .eq("id", id)
    .maybeSingle<{ name: string }>();
  return data?.name ?? null;
}

/** A contact by the id in its address: an account (u-), a form sent in (l-), or a student's parent (pe-). */
export async function contactName(id: string): Promise<string | null> {
  const [kind, ...rest] = id.split("-");
  const row = rest.join("-");
  if (!UUID.test(row)) return null;
  if (kind === "u") return personName(row);
  if (kind === "l") {
    const { data } = await adb()
      .from("marketing_leads")
      .select("name, email")
      .eq("id", row)
      .maybeSingle<{ name: string | null; email: string }>();
    return data ? data.name || data.email : null;
  }
  const { data } = await adb()
    .from("users")
    .select("parent_email_collected")
    .eq("id", row)
    .maybeSingle<{ parent_email_collected: string | null }>();
  return data?.parent_email_collected ?? null;
}
