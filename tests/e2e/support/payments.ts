// What the payment tests share: a new made-up person for each test, and the made-up Stripe
// (fake-stripe/server.ts, started by playwright.config.ts) that takes their money.
import { expect, type BrowserContext, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FIRST_COHORT } from "@/lib/marketing/offer";

export const STRIPE_HOME = process.env.FAKE_STRIPE_URL ?? "http://localhost:4242";

export const SIZES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  iPad: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true },
} as const;

/** The test database, or null where there is none: those tests are skipped. */
export function testDatabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!key || !/localhost|127\.0\.0\.1/.test(url)) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

let made = 0;
export interface Person {
  clerkId: string;
  id: string;
}
/** A new account with nothing on it, so no test meets another's purchases. */
export async function person(
  db: SupabaseClient,
  first: string,
  role: "student" | "parent" = "student"
): Promise<Person> {
  const key = `${Date.now().toString(36)}${process.pid}${made++}`;
  const clerkId = `dev_seed_e2e_${role}_${key}`;
  const { data, error } = await db
    .from("users")
    .insert({
      clerk_id: clerkId,
      email: `e2e.${key}@karman.local`,
      first_name: first,
      last_name: "Testperson",
      role,
      onboarding_completed_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw new Error(`test person: ${error.message}`);
  // past the portal's welcome card
  if (role === "student")
    await db
      .from("student_settings")
      .upsert(
        { user_id: data.id, welcomed_at: new Date().toISOString() },
        { onConflict: "user_id" }
      );
  return { clerkId, id: data.id };
}

/** Signs this browser in as the person, with Stripe's own script replaced by the made-up one. */
export async function signIn(context: BrowserContext, who: Person, baseURL: string) {
  await context.addCookies([{ name: "kp-dev-as", value: who.clerkId, url: baseURL }]);
  await context.addInitScript(`window.__FAKE_STRIPE__ = ${JSON.stringify(STRIPE_HOME)};`);
  await context.addInitScript(readFileSync(path.join(__dirname, "fake-stripe/browser.js"), "utf8"));
}

/** Asks the made-up Stripe for something a test needs to happen there. */
export async function stripe<T = Record<string, unknown>>(what: string, body?: object): Promise<T> {
  const r = await fetch(
    `${STRIPE_HOME}/_test/${what}`,
    body ? { method: "POST", body: JSON.stringify(body) } : undefined
  );
  const said = await r.json();
  if (!r.ok) throw new Error(`${what}: ${said.error?.message}`);
  return said as T;
}

/** A card nobody has used: each card gets one free trial. */
export const newCard = () => `4242${String(Math.floor(Math.random() * 1e12)).padStart(12, "0")}`;

export async function fillCard(page: Page, number = newCard()) {
  const phone = page.getByLabel("Mobile phone");
  if (!(await phone.inputValue())) await phone.fill("512 555 0143");
  await page.getByLabel("Card number").fill(number);
  await page.getByLabel("Expiration date").fill("12/34");
  await page.getByLabel("Security code").fill("123");
}

type Charge = { object: string; customer: string; amount: number; paid: boolean };
/** Every payment taken from the customer of this checkout, in dollars. */
export async function takenFrom(checkout: string): Promise<number[]> {
  const { objects } = await stripe<{ objects: (Charge & { id: string })[] }>("state");
  const customer = objects.find((o) => o.id === checkout)?.customer;
  return objects
    .filter((o) => o.object === "charge" && o.customer === customer && o.paid)
    .map((o) => o.amount / 100);
}

export const checkoutIn = (page: Page) => /cs_test_[a-z0-9]+/.exec(page.url())?.[0] ?? "";

/** The plans this person holds as bought, still on. */
export async function held(db: SupabaseClient, who: Person): Promise<string[]> {
  const [subs, grants] = await Promise.all([
    db
      .from("subscriptions")
      .select("plan_id")
      .eq("user_id", who.clerkId)
      .in("status", ["active", "trialing"]),
    db.from("plan_grants").select("plan_id").eq("user_id", who.clerkId).is("revoked_at", null),
  ]);
  return [...(subs.data ?? []), ...(grants.data ?? [])].map((r) => String(r.plan_id)).sort();
}

/** Nothing on the page is wider than the screen. */
export async function expectNoSideScroll(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
  ).toBeLessThanOrEqual(0);
}

/** The secret the test server signs a student's pay link with (playwright.config.ts). */
export const PAY_LINK_SECRET = process.env.CRON_SECRET ?? "made-up-secret-for-the-tests";

/** Puts the person in a class whose seats are sold, and returns the class. */
export async function cohortFor(db: SupabaseClient, who: Person): Promise<string> {
  const tutor = await db.from("users").select("id").eq("clerk_id", "dev_seed_tutor").single();
  // a class of their own: a real one is full after a few students
  const { data: cohort, error: failed } = await db
    .from("cohorts")
    .insert({
      ...{ name: `E2E ${who.clerkId}`, tier: "small_group", tutor_user_id: tutor.data?.id },
      ...{ sat_date: FIRST_COHORT.satDate, max_size: 6, status: "forming" },
    })
    .select("id")
    .single();
  if (failed) throw new Error(`test class: ${failed.message}`);
  const { error } = await db
    .from("cohort_members")
    .insert({ cohort_id: cohort!.id, user_id: who.id });
  if (error) throw new Error(`test class: ${error.message}`);
  return cohort!.id;
}

/** Connects a parent to their student, as a yes in the student's Settings does. */
export async function follow(db: SupabaseClient, parent: Person, kid: Person) {
  const { error } = await db
    .from("parent_student_links")
    .insert({ parent_user_id: parent.id, student_user_id: kid.id });
  if (error) throw error;
}
