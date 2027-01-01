// A Private session about to begin, as its student and its tutor see it, on a desktop, an iPad and a phone:
//   - Join on the student's Schedule and on the tutor's Today open one meeting: the student by their own
//     registration, the tutor never by it
//   - canceled while the student's page is open, it goes from that page by itself
//   - on a desktop, the offer to keep sessions in a calendar lies over nothing that can be pressed
// The student and the tutor are this file's own, made here and deleted at the end. It runs only against a local
// database, and no link reaches Zoom.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { isLocalDatabaseUrl } from "@/lib/dev/local-database";

const DB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const db = () => createClient(DB, SERVICE, { auth: { persistSession: false } });

const TUTOR = "dev_seed_e2e_join_tutor";
const STUDENT = "dev_seed_e2e_join_student";
const NAME = "Joining Student";
const MEETING = "90000000001";
/** The student's own way in, as Zoom gives it to someone registered. */
const OWN_LINK = `https://us02web.zoom.us/w/${MEETING}?tk=e2e-registration&pwd=e2e`;
const MIN = 60_000;

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const DEVICES = [
  { name: "desktop", use: DESKTOP },
  { name: "iPad", use: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true } },
  { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
];

/** users.id by Clerk id. */
const ids = new Map<string, string>();

async function clear() {
  const d = db();
  const people = await d.from("users").select("id").in("clerk_id", [TUTOR, STUDENT]);
  expect(people.error).toBeNull();
  const uuids = people.data!.map((p) => p.id as string);
  for (const gone of [
    await d.from("bookings").delete().in("student_id", uuids),
    await d.from("tutor_assignments").delete().in("student_user_id", uuids),
    await d.from("plan_grants").delete().eq("user_id", STUDENT),
    await d.from("users").delete().in("id", uuids),
  ])
    expect(gone.error).toBeNull();
}

async function make() {
  await clear();
  const d = db();
  const before = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const person = (clerk_id: string, role: string, name: string, more: object) => ({
    clerk_id,
    role,
    email: `${clerk_id}@example.test`,
    first_name: name.split(" ")[0],
    last_name: name.split(" ")[1],
    onboarding_completed_at: before,
    ...more,
  });
  for (const row of [
    person(TUTOR, "tutor", "Joining Tutor", { cal_event_type_id: "1" }),
    person(STUDENT, "student", NAME, {}),
  ]) {
    const made = await d.from("users").insert(row).select("id").single();
    expect(made.error).toBeNull();
    ids.set(row.clerk_id, made.data!.id);
  }
  const [tutor, student] = [ids.get(TUTOR)!, ids.get(STUDENT)!];
  for (const made of [
    await d.from("plan_grants").insert({
      user_id: STUDENT,
      plan_id: "private-10",
      source: "purchase",
      source_ref: `cs_${STUDENT}`,
      starts_at: before,
    }),
    await d.from("tutor_assignments").insert({ tutor_user_id: tutor, student_user_id: student }),
    // both welcomes have been answered, so neither opens over the page
    await d
      .from("tutor_settings")
      .insert({ tutor_user_id: tutor, tour_offered_at: before, tour_seen_at: before }),
    await d.from("student_settings").insert({ user_id: student, welcomed_at: before }),
  ])
    expect(made.error).toBeNull();
}

/** The student's one session: an hour that begins in three minutes. */
async function sessionSoon() {
  const d = db();
  const gone = await d.from("bookings").delete().eq("student_id", ids.get(STUDENT)!);
  expect(gone.error).toBeNull();
  const start = Date.now() + 3 * MIN;
  const made = await d.from("bookings").insert({
    student_id: ids.get(STUDENT),
    tutor_id: ids.get(TUTOR),
    plan_tier: "private",
    status: "scheduled",
    scheduled_start: new Date(start).toISOString(),
    scheduled_end: new Date(start + 60 * MIN).toISOString(),
    zoom_meeting_id: MEETING,
    zoom_join_url: OWN_LINK,
  });
  expect(made.error).toBeNull();
}

/** Zoom, and the tutor's booking calendar with every half hour of the next days open, answer from here. */
async function stub(context: BrowserContext) {
  // the placement exam a new Private student is asked for is put away, as "Later" does (entryAsk.ts)
  await context.addInitScript(() => sessionStorage.setItem("kp-entry-later", "1"));
  await context.route(/^https:\/\/([\w-]+\.)?zoom\.us\//, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Zoom</title>" })
  );
  await context.route(/\/api\/availability\?/, (route) => {
    const first = Math.ceil(Date.now() / (30 * MIN)) * 30 * MIN;
    const slots = Array.from({ length: 48 * 5 }, (_, i) => ({
      start: new Date(first + i * 30 * MIN).toISOString(),
    }));
    return route.fulfill({ json: { slots } });
  });
}

const openAs = (page: Page, who: string, to: string) =>
  page.goto(`/dev/as?who=${who}&to=${encodeURIComponent(to)}`);
// the first build of a portal can take most of a minute under next dev, and a busy server is slow to answer
const BUILD = { timeout: 75_000 };

const joinOf = (page: Page) =>
  page
    .getByRole("region", { name: "Next session" })
    .getByRole("button", { name: "Join", exact: true });

/** The address of the tab that `press` opens, once it has left the empty page it may begin on. */
async function opened(context: BrowserContext, press: () => Promise<void>): Promise<URL> {
  const [tab] = await Promise.all([context.waitForEvent("page"), press()]);
  await expect.poll(() => tab.url(), BUILD).toMatch(/^https:/);
  const url = new URL(tab.url());
  await tab.close();
  return url;
}

test.describe("a session about to begin", () => {
  test.skip(!isLocalDatabaseUrl(DB) || !SERVICE, "runs only on a local database");
  test.setTimeout(330_000);
  // a page kept by the service worker would answer in place of this file's own routes
  // and Join, which breathes once it can be pressed, holds still to be pressed
  test.use({ serviceWorkers: "block", contextOptions: { reducedMotion: "reduce" } });
  test.beforeAll(make);
  test.afterAll(clear);
  test.beforeEach(async ({ context }) => {
    await stub(context);
    await sessionSoon();
  });

  for (const device of DEVICES)
    test.describe(device.name, () => {
      test.use(device.use);

      test("the student and the tutor join one meeting, each as themselves", async ({
        page,
        context,
      }) => {
        await openAs(page, STUDENT, "/dashboard/student?page=schedule");
        await expect(joinOf(page)).toBeEnabled(BUILD);
        const student = await opened(context, () => joinOf(page).click());
        expect(student.href).toBe(OWN_LINK);

        await openAs(page, TUTOR, "/tutor?page=today");
        const banner = page.getByRole("region", { name: `Next: ${NAME}` });
        const join = banner.getByRole("button", { name: `Join Meeting, ${NAME}` });
        await expect(join).toBeEnabled(BUILD);
        const tutor = await opened(context, () => join.click());
        expect
          .soft(tutor.searchParams.has("tk"), "the tutor is not let in as the student")
          .toBe(false);
        expect(tutor.pathname).toBe(`/j/${MEETING}`);
      });

      test("canceled, it goes from a page left open", async ({ page }) => {
        await openAs(page, STUDENT, "/dashboard/student?page=schedule");
        await expect(joinOf(page)).toBeEnabled(BUILD);
        await page.evaluate(() => document.documentElement.setAttribute("data-e2e-same", ""));
        const canceled = await db()
          .from("bookings")
          .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
          .eq("student_id", ids.get(STUDENT)!);
        expect(canceled.error).toBeNull();
        // the page looks again each minute
        await expect(page.getByRole("button", { name: "Join", exact: true })).toHaveCount(0, {
          timeout: 180_000,
        });
        await expect(page.getByRole("region", { name: "Booking" })).toBeVisible();
        await expect(page.locator("html"), "it was never loaded anew").toHaveAttribute(
          "data-e2e-same"
        );
      });
    });

  test.describe("the calendar offer", () => {
    test.use(DESKTOP);

    test("lies over nothing that can be pressed", async ({ page }) => {
      await openAs(page, STUDENT, "/dashboard/student?page=schedule");
      const offer = page.getByText("Add sessions to your calendar", { exact: true }).locator("..");
      await expect(offer.getByRole("button", { name: "Apple Calendar" })).toBeEnabled(BUILD);
      const book = page.getByRole("region", { name: "Booking" });
      // the open times are in, so what could be covered is there
      await expect(book.getByRole("button", { name: /^\d+:\d\d [AP]M/ }).first()).toBeVisible(
        BUILD
      );
      const under = await offer.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const found = new Set<string>();
        for (let x = r.left + 1; x < r.right; x += 6)
          for (let y = r.top + 1; y < r.bottom; y += 6)
            for (const at of document.elementsFromPoint(x, y)) {
              const press = at.closest("button, a, input, textarea");
              if (press && !el.contains(press))
                found.add(press.textContent || press.getAttribute("aria-label") || press.tagName);
            }
        return [...found];
      });
      expect.soft(under).toEqual([]);
      const [a, b] = [(await offer.boundingBox())!, (await book.boundingBox())!];
      expect(a.x + a.width, "at the right edge").toBeGreaterThan(1400);
      expect(b.y, "the Book card begins below it").toBeGreaterThanOrEqual(a.y + a.height);
    });
  });
});
