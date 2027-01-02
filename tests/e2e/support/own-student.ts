import type { Page } from "@playwright/test";

// A test's own invented student, so no other test's work gets in its way (an exam is taken once).

const DB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

/** One request to the local database. */
export async function rest(path: string, init: RequestInit) {
  const res = await fetch(`${DB}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: KEY!,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!res.ok) throw new Error(`${init.method} ${path}: ${res.status} ${await res.text()}`);
  return res;
}

/** Rows are written only to CI's throwaway database: CI is set AND the database is on this machine. */
export const LOCAL_CI = (() => {
  if (!process.env.CI || !DB || !KEY) return false;
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(DB).hostname);
  } catch {
    return false;
  }
})();

/** The student, shaped like the seed's own Pro student (scripts/seed-dev.mjs), welcomed already. */
export async function seedStudent(student: string) {
  const aMonthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [user] = (await (
    await rest("users?on_conflict=clerk_id", {
      method: "POST",
      headers: { Prefer: "return=representation,resolution=merge-duplicates" },
      body: JSON.stringify({
        clerk_id: student,
        email: `${student.replaceAll("_", "-")}@karman.local`,
        first_name: "Exam",
        last_name: "Taker",
        role: "student",
        onboarding_completed_at: aMonthAgo,
        goal_sat_score: 1450,
      }),
    })
  ).json()) as { id: string }[];
  await rest("subscriptions?on_conflict=stripe_subscription_id", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify({
      user_id: student,
      stripe_subscription_id: `sub_${student}`,
      stripe_customer_id: `cus_${student}`,
      status: "active",
      plan_id: "pro",
      billing_term: "month",
      current_period_end: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      created_at: aMonthAgo,
    }),
  });
  await rest("student_settings?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: user.id, welcomed_at: aMonthAgo }),
  });
}

/** Takes the student away again, sittings and all. */
export async function clearStudent(student: string) {
  // a sitting's answers go with it (on delete cascade)
  await rest(`exam_sittings?student_id=eq.${student}`, { method: "DELETE" });
  await rest(`subscriptions?stripe_subscription_id=eq.sub_${student}`, { method: "DELETE" });
  // its settings go with it. A row the app wrote for the student on its own (the exam's coins, say)
  // can hold the account in place; on CI's throwaway database it is then simply left.
  await rest(`users?clerk_id=eq.${student}`, { method: "DELETE" }).catch(() => undefined);
}

/** Signs the page in as this student (the development header). */
export async function asStudent(page: Page, student: string) {
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({ headers: { ...route.request().headers(), "x-dev-as": student } })
  );
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
}
