// The Summit Scholarship goes with one class (founder, 2027-01-01: "March only, The Summit Scholarship"): every
// place says so from one setting, only its students are shown it, and the server refuses a claim from any
// other. Made-up students.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  put: vi.fn(async () => undefined),
  portal: {} as Record<string, unknown>,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/portal/own-student", () => ({
  viewedStudent: async () => ({ ok: true, student: { id: "u1", clerkId: "c1" } }),
}));
vi.mock("@/app/dashboard/student/_portal/portalData", () => ({ usePortalData: () => t.portal }));
vi.mock("@/lib/portal/plan-word-actions", () => ({ actionPlanEndSeen: vi.fn() }));

import { PlanEnded } from "@/app/dashboard/student/_portal/PlanEnded";
import { Scholarship } from "@/app/dashboard/student/_portal/SettingsScholarship";
import { NAMES, hasScholarship, setsFor } from "@/app/dashboard/student/_portal/settingsFolders";
import TermsPage from "@/app/(site)/terms/page";
import { pricingData } from "@/components/site/deal/pricing-data";
import { karmanFacts } from "@/lib/chat-assistant/facts";
import { COHORT_SCHOLARSHIP, NEXT_PROGRAMS, SCHOLARSHIP_COHORTS } from "@/lib/marketing/offer";
import { pairs, section } from "@/lib/marketing/site-copy";
import type { PortalData } from "@/lib/portal/data";
import { actionScholarship } from "@/lib/portal/scholarship-actions";
import { SCHOLARSHIP_CLASS, isScholarshipClass, scholarshipClassWords } from "./class";
import { scholarshipOffered } from "./offered";
import { submitClaim } from "./service";
import type { PrivateFileStore } from "./storage";

const NAME = "The Summit Scholarship";
const MARCH = "the class that starts the week of March 1, 2027";
const WRONG = /every cohort|each cohort|per cohort|every 9-week|cohort scholarship/i;
const [march, next] = NEXT_PROGRAMS;
const cohort = (id: string, satDate: string, more = {}) => ({
  id,
  name: id,
  tier: "small_group",
  status: "active",
  created_at: "2027-01-10T12:00:00Z",
  ended_at: null,
  sat_date: satDate,
  ...more,
});
const member = (cohort_id: string, more = {}) => ({
  user_id: "u1",
  cohort_id,
  joined_at: "2027-02-01T12:00:00Z",
  left_at: null,
  ...more,
});
const seat = (program_id: string) => ({
  clerk_user_id: "c1",
  program_id,
  status: "paid",
  paid_at: "2027-01-20T12:00:00Z",
});

beforeEach(() => {
  t.put.mockClear();
  t.tables = {
    users: [{ id: "u1", clerk_id: "c1", role: "student", email: null }],
    cohorts: [cohort("march-class", march.satDate), cohort("next-class", next.satDate)],
    cohort_members: [],
    seat_reservations: [],
    scholarship_claims: [],
  };
});

describe("the one setting", () => {
  it("is the class of March 1, and names any class added to it", () => {
    expect(SCHOLARSHIP_COHORTS).toEqual([march.id]);
    expect(SCHOLARSHIP_CLASS).toBe(MARCH);
    const both = [march.id, next.id];
    expect(scholarshipClassWords(both)).toBe(
      "the classes that start the week of March 1, 2027 and the week of April 5, 2027"
    );
    const class2 = { tier: "small_group", satDate: next.satDate };
    expect(isScholarshipClass(class2)).toBe(false);
    expect(isScholarshipClass(class2, both)).toBe(true);
    expect(isScholarshipClass({ tier: "group", satDate: march.satDate })).toBe(false);
  });
});

describe("what each place says", () => {
  it("the Terms: its name, its class, the old address", () => {
    const html = renderToStaticMarkup(<TermsPage />);
    const at = html.indexOf('<section id="cohort-scholarship">');
    expect(at).toBeGreaterThan(0);
    const said = html.slice(at, html.indexOf("</section>", at));
    expect(said).toContain(`<h2>12. ${NAME}</h2>`);
    expect(said).toContain(`${NAME} is for ${MARCH}. It is not offered to students in any other`);
    expect(said).toContain("One scholarship in that class and one per student.");
    expect(said).not.toMatch(WRONG);
  });

  it("the plan card, the FAQ and the assistants", () => {
    const award = pricingData(new Date("2027-01-02T18:00:00Z")).tutor[0].award;
    expect(award?.name).toBe(NAME);
    expect(JSON.stringify(award)).toContain(`Only for ${MARCH}.`);
    expect(JSON.stringify(award)).not.toMatch(WRONG);

    const faq = pairs(section(71).money).find(([q]) => q === "Is there a scholarship?")?.[1];
    expect(faq).toContain(`${NAME}. It is only for ${MARCH}.`);
    expect(faq).not.toMatch(WRONG);

    const facts = karmanFacts(new Date("2027-01-02T18:00:00Z"));
    expect(facts).toContain(`${NAME} (only for ${MARCH}`);
    expect(facts).not.toMatch(/every cohort gets|cohort scholarship/i);
  });

  it("the student's folder and the line after the Cohort", () => {
    expect(NAMES.scholarship).toBe(NAME);
    t.portal = { planEnd: { planId: "cohort", key: "k", day: "2027-05-02" }, scholarship: true };
    const folder = renderToStaticMarkup(<Scholarship />);
    expect(folder).toContain(`${NAME} is for ${MARCH}.`);
    expect(folder).not.toMatch(WRONG);
    expect(renderToStaticMarkup(<PlanEnded />)).toContain(`for ${NAME}.`);
    t.portal = { ...t.portal, scholarship: false };
    const other = renderToStaticMarkup(<PlanEnded />);
    expect(other).toContain("Your Cohort is over");
    expect(other).not.toMatch(/scholarship/i);
  });

  it("nowhere in the source still offers it to every cohort, or by its old name", () => {
    const root = path.join(process.cwd(), "src");
    const old =
      /cohort scholarship|(every|each|per) cohort[^.\n]{0,60}(scholarship|wins|gets)|scholarship[^.\n]{0,60}(every|each|per) cohort|top student of every cohort/i;
    const found = (readdirSync(root, { recursive: true }) as string[])
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|types\/supabase/.test(f))
      .filter((f) => old.test(readFileSync(path.join(root, f), "utf8")));
    expect(found).toEqual([]);
  });
});

describe("who is shown it", () => {
  const shown = (held = true) => scholarshipOffered({ userId: "u1", clerkId: "c1" }, held);

  it("a student in the class, or with a seat in it and no class yet", async () => {
    expect(await shown()).toBe(false);
    t.tables.cohort_members = [member("march-class")];
    expect(await shown()).toBe(true);
    expect(await shown(false)).toBe(false);
    t.tables.cohort_members = [];
    t.tables.seat_reservations = [seat(march.id)];
    expect(await shown()).toBe(true);
  });

  it("never a student of another class, whatever seat they first paid for", async () => {
    t.tables.seat_reservations = [seat(next.id)];
    expect(await shown()).toBe(false);
    t.tables.seat_reservations = [seat(march.id)];
    t.tables.cohort_members = [
      member("march-class", { left_at: "2027-03-20T12:00:00Z" }),
      member("next-class"),
    ];
    expect(await shown()).toBe(false);
  });

  it("still a student who finished it, in a class since or not", async () => {
    t.tables.cohort_members = [
      member("march-class", { left_at: "2027-05-03T12:00:00Z" }),
      member("next-class", { joined_at: "2027-05-03T12:00:00Z" }),
    ];
    expect(await shown()).toBe(true);
    // and the form lists that class alone
    const r = await actionScholarship({});
    expect(r.ok && r.cohorts).toEqual([{ id: "march-class", name: "march-class" }]);
  });

  it("the folder follows it, not the plan", () => {
    const on = (scholarship: boolean) =>
      hasScholarship({ planId: "cohort", scholarship } as PortalData, "cohort");
    expect(on(true)).toBe(true);
    expect(on(false)).toBe(false);
    expect(setsFor("cohort", on(false))[0].keys).not.toContain("scholarship");
  });
});

describe("the server", () => {
  const store = { driver: "local", put: t.put } as unknown as PrivateFileStore;
  const send = (cohortId: string) =>
    submitClaim(
      {
        clerkId: "c1",
        cohortId,
        declaredTotalScore: 1500,
        declaredTestDate: "2027-05-01",
        fileName: "report.pdf",
        bytes: new TextEncoder().encode("not a pdf"),
      },
      store
    );

  it("refuses a claim for another class and keeps nothing", async () => {
    t.tables.cohort_members = [member("next-class")];
    await expect(send("next-class")).rejects.toThrow(`${NAME} is only for ${MARCH}.`);
    expect(t.put).not.toHaveBeenCalled();
    expect(t.tables.scholarship_claims).toEqual([]);
  });

  it("refuses a student moved out of it, and lets its own student through to the next check", async () => {
    t.tables.cohort_members = [member("march-class", { left_at: "2027-03-20T12:00:00Z" })];
    await expect(send("march-class")).rejects.toThrow("a cohort you joined");
    t.tables.cohort_members = [member("march-class")];
    await expect(send("march-class")).rejects.toThrow("isn't a PDF");
  });
});

it("one award, its amounts unchanged", () => {
  expect(COHORT_SCHOLARSHIP).toMatchObject({ amount: 1500, satWithinDays: 60, claimDays: 30 });
});
