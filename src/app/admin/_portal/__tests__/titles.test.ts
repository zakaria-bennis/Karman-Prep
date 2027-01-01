// The browser's tab says who or what a page is about, and Karman once. Nothing is read for anyone but an admin.
// Invented people.
import { beforeEach, expect, it, vi } from "vitest";
import { resolveTitle } from "next/dist/lib/metadata/resolvers/resolve-title";

const m = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  down: null as string | null,
  admin: true,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase(m.tables, { fails: (table) => table === m.down }).client;
  return { createAdminClient: () => db };
});
vi.mock("@/lib/admin/portal/guard", () => ({
  adminPage: async () => {
    if (!m.admin) throw new Error("redirect");
  },
}));

import { metadata as layout } from "../../layout";
import { metadata as today } from "../../page";
import * as application from "../../applications/[id]/page";
import * as person from "../../people/[id]/page";
import * as lesson from "../../curriculum/[nodeId]/page";
import * as schools from "../../schools/page";
import * as classPage from "../../cohorts/[id]/page";
import * as contact from "../../crm/[id]/page";
import { getNodes } from "@/data/curriculum";

const ID = "00000000-0000-4000-8000-000000000001";
const SITE = "%s | Karman";
const under = resolveTitle(layout.title, SITE).template;
/** What the tab says, as Next.js puts the site's, the admin's and the page's titles together. */
const tab = (t: unknown, template: string | null = under) =>
  resolveTitle(t as string, template).absolute;
const at = { params: Promise.resolve({ id: ID }) };

beforeEach(() => {
  m.down = null;
  m.admin = true;
  for (const k of Object.keys(m.tables)) delete m.tables[k];
  Object.assign(m.tables, {
    users: [{ id: ID, first_name: "Maya", last_name: "Test", email: "m@example.com" }],
    cohorts: [{ id: ID, name: "Tuesday class" }],
    schools: [{ id: ID, name: "Cedar Hill High" }],
    marketing_leads: [{ id: ID, name: null, email: "dana@example.com" }],
    tutor_applications: [{ id: ID, name: "Bo Lee" }],
  });
});

it("says Karman once on Today and where a page has no name", () => {
  expect(tab(today.title, SITE)).toBe("Today | Karman admin");
  expect(tab(layout.title, SITE)).toBe("Karman admin");
});

it("names the person, the class, the applicant, the contact, the school and the lesson", async () => {
  expect(tab((await person.generateMetadata(at)).title)).toBe("Maya Test | Karman admin");
  expect(tab((await classPage.generateMetadata(at)).title)).toBe("Tuesday class | Karman admin");
  expect(tab((await application.generateMetadata(at)).title)).toBe("Bo Lee | Karman admin");
  const lead = { params: Promise.resolve({ id: `l-${ID}` }) };
  expect(tab((await contact.generateMetadata(lead)).title)).toBe("dana@example.com | Karman admin");
  const one = { searchParams: Promise.resolve({ school: ID }) };
  expect(tab((await schools.generateMetadata(one)).title)).toBe("Cedar Hill High | Karman admin");
  const node = getNodes("reading")[0];
  const open = { params: Promise.resolve({ nodeId: node.id }), searchParams: Promise.resolve({}) };
  expect(tab((await lesson.generateMetadata(open)).title)).toBe(`${node.topic} | Karman admin`);
});

it("keeps the plain word when the name cannot be read, and reads nothing for anyone else", async () => {
  m.down = "users";
  expect((await person.generateMetadata(at)).title).toBe("Person");
  m.down = null;
  m.admin = false;
  await expect(person.generateMetadata(at)).rejects.toThrow("redirect");
});
