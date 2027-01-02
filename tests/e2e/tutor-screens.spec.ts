// An outside tutor's screens, used as a tutor uses them, on a desktop, an iPad and a phone:
//   - the second tap of a double tap does nothing to the box the first one opened
//   - a session is added on a day that has passed, and canceled; Back closes a box and stays on the page
//   - a status keeps the parents' address typed in it, and says why it can't go and when it is full
//   - a student who is away is still found, and Tab goes on past the skills found for a lesson
//   - at 320 wide, the days on Statuses and on Today's banner can be read whole
//   - a session canceled on one page goes from the other too
//   - quick moves on a slow connection end on the last one, and never load the whole page again
//   - the menu hears a press right after Escape, and Back goes through the tour step by step
// The suite's seed has no outside tutor, so this makes one with eight students, and deletes them at the
// end. It runs only against a local database, and never presses Send.
import { expect as check, test, type Locator, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { isLocalDatabaseUrl } from "@/lib/dev/local-database";

// A busy site is slow, and that is no fault of the page's: each check waits as long as one may take.
const expect = check.configure({ timeout: 45_000 });

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const db = () => createClient(URL, SERVICE, { auth: { persistSession: false } });

const TUTOR = "dev_seed_e2e_screens_tutor";
const ONE = "Student One";
const LONG = "Bartholomew Featherstone";
const AWAY = "Zoë Away";
/** Eight, since Students has its search from eight on. */
const NAMES = [
  ONE,
  LONG,
  AWAY,
  "Student Four",
  "Student Five",
  "Student Six",
  "Student Seven",
  "Student Eight",
];
const clerkOf = (i: number) => `dev_seed_e2e_screens_student_${i + 1}`;
const CLERKS = [TUTOR, ...NAMES.map((_, i) => clerkOf(i))];

const DEVICES = [
  { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  { name: "iPad", use: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true } },
  { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
];

/** That many days from today, at this hour on this computer's clock. */
function at(days: number, hour: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}
const two = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** "Wednesday, December 30" */
const longDay = (d: Date) =>
  d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
/** "Wed, Dec 30" */
const shortDay = (d: Date) =>
  d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

/** users.id by Clerk id. */
const ids = new Map<string, string>();

async function clear() {
  const d = db();
  // the code, the sessions and the tutor's choices go with the people
  for (const gone of [
    await d.from("subscriptions").delete().eq("user_id", TUTOR),
    await d.from("users").delete().in("clerk_id", CLERKS),
  ])
    expect(gone.error).toBeNull();
}

async function make() {
  await clear();
  const d = db();
  const person = (clerk_id: string, role: string, name: string) => ({
    clerk_id,
    role,
    email: `${clerk_id}@example.test`,
    first_name: name.split(" ")[0],
    last_name: name.split(" ")[1],
    onboarding_completed_at: new Date().toISOString(),
  });
  const people = await d
    .from("users")
    .insert([
      person(TUTOR, "affiliate_tutor", "Screens Tutor"),
      ...NAMES.map((name, i) => person(clerkOf(i), "student", name)),
    ])
    .select("id, clerk_id");
  expect(people.error).toBeNull();
  for (const p of people.data!) ids.set(p.clerk_id, p.id);
  const tutor = ids.get(TUTOR)!;
  const plan = await d.from("subscriptions").insert({
    user_id: TUTOR,
    stripe_customer_id: `cus_${TUTOR}`,
    stripe_subscription_id: `sub_${TUTOR}`,
    status: "active",
    plan_id: "tutor-affiliate",
    billing_term: "month",
    current_period_end: at(20, 12).toISOString(),
  });
  expect(plan.error).toBeNull();
  const group = await d
    .from("tutor_affiliates")
    .insert({ tutor_user_id: tutor })
    .select("id")
    .single();
  expect(group.error).toBeNull();
  const code = await d
    .from("tutor_affiliate_codes")
    .insert({ affiliate_id: group.data!.id, code: "E2ES-CRNS" })
    .select("id")
    .single();
  expect(code.error).toBeNull();
  for (const made of [
    await d.from("tutor_affiliate_redemptions").insert(
      NAMES.map((_, i) => ({
        affiliate_id: group.data!.id,
        code_id: code.data!.id,
        student_user_id: ids.get(clerkOf(i)),
      }))
    ),
    // the welcome has been answered, so it does not open over the page
    await d.from("tutor_settings").insert({
      tutor_user_id: tutor,
      tour_offered_at: new Date().toISOString(),
      tour_seen_at: new Date().toISOString(),
    }),
    await d.from("tutor_student_prefs").insert({
      tutor_user_id: tutor,
      student_user_id: ids.get(clerkOf(NAMES.indexOf(AWAY))),
      away_until: dayKey(at(7, 12)),
    }),
  ])
    expect(made.error).toBeNull();
}

/** The tutor's sessions are these, of an hour each, and no others. */
async function sessionsAre(...list: { who: string; start: Date }[]) {
  const d = db();
  const tutor = ids.get(TUTOR)!;
  const gone = await d.from("tutor_own_sessions").delete().eq("tutor_user_id", tutor);
  expect(gone.error).toBeNull();
  if (!list.length) return;
  const made = await d.from("tutor_own_sessions").insert(
    list.map(({ who, start }) => ({
      tutor_user_id: tutor,
      student_user_id: ids.get(clerkOf(NAMES.indexOf(who))),
      starts_at: start.toISOString(),
      minutes: 60,
    }))
  );
  expect(made.error).toBeNull();
}

/** Signed in as the tutor, on this page of the portal. */
async function openAs(page: Page, name: string) {
  await page.goto(`/dev/as?who=${TUTOR}&to=${encodeURIComponent(`/tutor?page=${name}`)}`);
  // the first build of the portal can take most of a minute under next dev
  await expect(page.getByRole("navigation", { name: "Tutor portal" })).toBeVisible({
    timeout: 75_000,
  });
  // its code can come long after its picture. A press until then is kept for a while, and then let go of by design
  await page.waitForFunction(() => "__kpAwake" in window, null, { timeout: 120_000 });
  // the dev server's own badge lies over the phone's menu
  await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
}

/** A press soon after another at the same spot is taken for a double tap and does nothing (onePress.ts). A person reads
 *  what came up first, so what stands where the last press was is pressed after longer than that. */
async function readFirst() {
  const since = Date.now();
  await expect.poll(() => Date.now() - since).toBeGreaterThan(600);
}

const cardOf = (page: Page, who: string) =>
  page.getByRole("region", { name: "Week" }).getByRole("button", { name: who });

/** On Schedule, the week yesterday is in: on a Sunday that is the week before. */
async function toYesterday(page: Page) {
  const before = page.getByRole("button", { name: "The week before" });
  await expect(before).toBeVisible();
  if (new Date().getDay() === 0) await before.click();
}

/** A box closed any other way takes its step in the history away with it, a moment later. */
async function closeBox(page: Page, box: Locator) {
  await box.getByRole("button", { name: "Close" }).click();
  await expect(box).toBeHidden();
  await expect.poll(() => page.evaluate(() => !window.history.state?.kpPlay)).toBe(true);
}

/** Two quick taps (or clicks) at one spot of one of `any`, each of which opens `box`. The spot is one where the
 *  box then has something to press: one of its buttons if it can be, else the veil around it. Answers which.
 *  `arrive` opens the page `any` is on. */
async function pressTwice(
  page: Page,
  touch: boolean,
  arrive: () => Promise<void>,
  any: Locator,
  box: Locator
): Promise<string> {
  await arrive();
  await expect(any.last()).toBeVisible();
  const from = await any.elementHandles();
  // opened once to look, as it comes up: a second tap is there before the box has slid into its place
  const spot = await page.evaluate(async (from) => {
    const opens = from as HTMLElement[];
    opens.at(-1)!.scrollIntoView({ block: "nearest", behavior: "instant" });
    opens.at(-1)!.click();
    await new Promise((drawn) => setTimeout(drawn));
    const box = document.querySelector("[role=dialog]");
    if (!box) return null;
    const scroll = window.scrollY;
    const rects = opens.map((el) => el.getBoundingClientRect());
    const on = (x: number, y: number) =>
      rects.some((r) => x > r.left + 3 && x < r.right - 3 && y > r.top + 3 && y < r.bottom - 3);
    let best: { x: number; y: number; scroll: number; off: number } | null = null;
    for (const b of box.querySelectorAll("button:not([aria-label='Close'])")) {
      const r = b.getBoundingClientRect();
      for (let y = r.top + 2; y < r.bottom - 2; y += 2)
        for (let x = r.left + 8; x < r.right - 8; x += 8) {
          // as near the middle of its height as can be
          const off = Math.abs(y - r.top - r.height / 2);
          if (on(x, y) && off < (best?.off ?? 12) && b.contains(document.elementFromPoint(x, y)))
            best = { x, y, scroll, off };
        }
    }
    if (best) return best;
    for (const r of rects)
      for (const y of [r.top + 4, r.top + r.height / 2, r.bottom - 4])
        for (const x of [r.left + 4, r.left + r.width / 2, r.right - 4]) {
          const there = document.elementFromPoint(x, y);
          if (there && !box.contains(there)) return { x, y, scroll };
        }
    return null;
  }, from);
  await expect(box).toBeVisible();
  expect(spot, "the second tap has something to land on").not.toBeNull();
  await closeBox(page, box);
  const { x, y, scroll } = spot!;
  // going back a step can scroll the page too, so it is put there until it stays
  await expect
    .poll(() =>
      page.evaluate(
        ({ from, x, y, scroll }) => {
          window.scrollTo({ top: scroll, behavior: "instant" });
          return from.some((el) => el.contains(document.elementFromPoint(x, y)));
        },
        { from, x, y, scroll }
      )
    )
    .toBe(true);
  const address = page.url();
  const heard = await page.evaluateHandle(() => {
    const on: { on: string; at: number }[] = [];
    window.addEventListener(
      "click",
      (e) => {
        const box = document.querySelector("[role=dialog]");
        const el = e.target as Element;
        const button = el.closest("button")?.textContent ?? "no button";
        on.push({ on: !box ? "no box yet" : box.contains(el) ? button : "veil", at: e.timeStamp });
      },
      true
    );
    return on;
  });
  if (touch) {
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
  } else await page.mouse.dblclick(x, y);
  await expect.poll(() => heard.evaluate((on) => on.length)).toBe(2);
  const [first, second] = await heard.evaluate((on) => on);
  expect(first.on).toBe("no box yet");
  // Two taps that a busy computer sent far apart are no double tap; and the box was sliding up, and can have
  // brought a gap between its buttons under the finger, which says nothing. Then it is done over.
  if (second.at - first.at > 400 || second.on === "no button")
    return pressTwice(page, touch, arrive, any, box);
  // asked of the browser itself: a box on its way out is still drawn for a moment, but the page behind it is no
  // longer held still, and the address is another before the next page is drawn
  const after = await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            done({ behind: document.documentElement.style.overflow, address: window.location.href })
          )
        )
      )
  );
  expect(after, `after a second tap on its "${second.on}"`).toEqual({ behind: "hidden", address });
  return second.on;
}

/** Whether these words of `of` can be read whole: on the screen, and cut by nothing around them. */
const howShown = (of: Locator, words: string) =>
  of.evaluate((el, words) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let text = walk.nextNode() as Text | null;
    while (text && !text.data.includes(words)) text = walk.nextNode() as Text | null;
    if (!text) return "not there";
    const range = document.createRange();
    range.setStart(text, text.data.indexOf(words));
    range.setEnd(text, text.data.indexOf(words) + words.length);
    const r = range.getBoundingClientRect();
    if (!r.width) return "not shown";
    if (r.left < 0 || r.right > window.innerWidth) return "off the screen";
    for (let n = text.parentElement; n; n = n.parentElement) {
      if (getComputedStyle(n).overflowX === "visible") continue;
      const b = n.getBoundingClientRect();
      if (r.left < b.left - 1 || r.right > b.right + 1) return "cut";
    }
    return "whole";
  }, words);

/** The words of a heading that are broken over two lines. */
const broken = (of: Locator) =>
  of.evaluate((el) => {
    const text = el.firstChild as Text;
    return [...text.data.matchAll(/\S+/g)]
      .filter((m) => {
        const range = document.createRange();
        range.setStart(text, m.index);
        range.setEnd(text, m.index + m[0].length);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
      })
      .map((m) => m[0]);
  });

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

// What can be looked at on its own is a soft check, so one run names every fault.
test.describe("an outside tutor's screens", () => {
  test.skip(!isLocalDatabaseUrl(URL) || !SERVICE, "runs only on a local database");
  test.setTimeout(240_000);
  test.beforeAll(make);
  test.afterAll(clear);

  for (const device of DEVICES)
    test.describe(device.name, () => {
      test.use(device.use);

      test("a double tap on a session presses nothing in its box", async ({ page, hasTouch }) => {
        // a day so full that one of its cards lies where the box puts its buttons
        await sessionsAre(
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((h) => ({ who: ONE, start: at(-1, h) }))
        );
        const arrive = async () => {
          await openAs(page, "schedule");
          await toYesterday(page);
        };
        const session = page.getByRole("dialog", { name: ONE });
        const hit = await pressTwice(page, hasTouch, arrive, cardOf(page, ONE), session);
        // on a desktop a day at the side of the week has only the veil over it
        if (hasTouch) expect(hit).not.toBe("veil");
        await expect(session).toBeVisible();
        // still on its first screen, none of its buttons pressed
        await expect(session.getByRole("button", { name: "Write status" })).toBeVisible();
        await expect(session.getByRole("button", { name: "Cancel session" })).toBeVisible();
        await expect(session.getByRole("button", { name: "Keep session" })).toBeHidden();
        await expect(page).toHaveURL(/page=schedule/);
      });

      test("a double tap on Add a session leaves its box open", async ({ page, hasTouch }) => {
        await sessionsAre();
        const arrive = () => openAs(page, "schedule");
        const add = page.getByRole("dialog", { name: "Add a session" });
        const open = page.getByRole("button", { name: "Add a session" });
        await pressTwice(page, hasTouch, arrive, open, add);
        await expect(add).toBeVisible();
        await expect(add.getByRole("button", { name: "Add session" })).toBeEnabled();
        await expect(add.getByRole("switch")).toHaveAttribute("aria-checked", "true");
      });

      test("Back closes a box, and only the box", async ({ page }) => {
        await sessionsAre();
        await openAs(page, "schedule");
        const open = page.getByRole("button", { name: "Add a session" });
        const add = page.getByRole("dialog", { name: "Add a session" });
        await open.click();
        await expect(add).toBeVisible();
        await page.goBack();
        await expect(add).toBeHidden();
        await expect(page).toHaveURL(/page=schedule/);
        await expect(open).toBeVisible();
      });

      test("a session on a past day is added once, then canceled", async ({ page }) => {
        await sessionsAre();
        const day = at(-1, 10);
        await openAs(page, "schedule");
        await toYesterday(page);
        const add = page.getByRole("dialog", { name: "Add a session" });
        await page.getByRole("button", { name: "Add a session" }).click();
        await add.getByRole("combobox", { name: /^Student/ }).selectOption({ label: ONE });
        await expect(add.getByRole("switch")).toHaveAttribute("aria-checked", "true");
        await add.getByLabel("Day").fill(dayKey(day));
        await add.getByLabel("Starts").fill("10:00");
        await expect.soft(add.getByRole("switch")).toHaveAttribute("aria-checked", "false");
        await expect
          .soft(add.getByText("This one has passed. You'll write its status."))
          .toBeVisible();
        await add.getByRole("button", { name: "Add session" }).click();
        await expect(add.getByText(`${ONE}: `)).toBeVisible();
        await readFirst();
        await add.getByRole("button", { name: "Done" }).click();
        await expect(add).toBeHidden();

        const card = cardOf(page, ONE);
        await expect(card).toHaveCount(1);
        await card.click();
        const session = page.getByRole("dialog", { name: ONE });
        await session.getByRole("button", { name: "Cancel session" }).click();
        // the question says which session it is about
        await expect(session.getByRole("button", { name: "Keep session" })).toBeVisible();
        await expect.soft(session.getByText(longDay(day))).toBeVisible();
        await readFirst();
        await session.getByRole("button", { name: "Cancel session" }).click();
        await expect(session).toBeHidden();
        await expect(card).toHaveCount(0);
      });

      test("quick moves on a slow connection end on the last one", async ({ page, hasTouch }) => {
        await sessionsAre({ who: ONE, start: at(-1, 10) });
        await openAs(page, "schedule");
        await toYesterday(page);
        const menu = page.getByRole("navigation", { name: "Tutor portal" });
        let loads = 0;
        page.on("request", (r) => {
          if (r.isNavigationRequest() && r.frame() === page.mainFrame()) loads++;
        });
        // what the portal reads and saves is answered late, each by another time
        const waits = [1900, 300, 1400, 0, 2000, 700];
        let asked = 0;
        let open = 0;
        await page.route(/\/tutor(\?|$)|\/api\/tutor\/portal/, async (route) => {
          if (route.request().isNavigationRequest()) return route.continue();
          open++;
          await new Promise((late) => setTimeout(late, waits[asked++ % waits.length]));
          await route.continue().catch(() => {});
          open--;
        });

        const card = cardOf(page, ONE);
        await card.click();
        await page.getByRole("button", { name: "Cancel session" }).click();
        await expect(page.getByRole("button", { name: "Keep session" })).toBeVisible();
        await page.getByRole("button", { name: "Cancel session" }).click();
        await expect(page.getByRole("dialog")).toBeHidden();

        // on a desktop on its picture: the rest of the menu lies under the page until the mouse is on it
        const picture = hasTouch ? {} : { position: { x: 20, y: 20 } };
        const go = (name: string) => () =>
          menu.getByRole("button", { name, exact: true }).click(picture);
        const round = [
          ...[go("Students"), go("Statuses"), go("Today"), () => page.goBack()],
          ...[go("Schedule"), () => page.goBack(), () => page.goForward(), go("Students")],
          ...[go("Today"), go("Statuses")],
        ];
        for (const move of [...round, ...round]) {
          await move();
          // half a second apart, as by someone who knows where they are going
          const since = Date.now();
          await expect.poll(() => Date.now() - since, { intervals: [50] }).toBeGreaterThan(450);
        }
        const title = page.getByRole("heading", { level: 1 });
        await expect.poll(() => asked > 0 && open === 0).toBe(true);
        await expect(title).toHaveText("Statuses");
        await expect(page).toHaveURL(/page=statuses/);
        expect(loads, "the whole page loaded again").toBe(0);
        // and what was saved on the way is there
        await go("Schedule")();
        await expect(title).toHaveText("Schedule");
        await toYesterday(page);
        await expect(card).toHaveCount(0);
      });

      test("the menu hears a press right after Escape closed a box", async ({ page }) => {
        await sessionsAre({ who: ONE, start: at(-1, 10) });
        await openAs(page, "schedule");
        await toYesterday(page);
        const menu = page.getByRole("navigation", { name: "Tutor portal" });
        const spot = (await menu.getByRole("button", { name: "Students" }).boundingBox())!;
        await cardOf(page, ONE).click();
        await expect(page.getByRole("dialog", { name: ONE })).toBeVisible();
        await readFirst();
        await page.keyboard.press("Escape");
        // at once, where the menu is: never waiting until nothing lies over it
        await page.mouse.click(spot.x + 20, spot.y + 20);
        await expect(page).toHaveURL(/page=students/);
      });

      test("Back goes through the tour, and no class is in it", async ({ page }) => {
        const tour = await db()
          .from("tutor_settings")
          .update({ tour_seen_at: null })
          .eq("tutor_user_id", ids.get(TUTOR)!);
        expect(tour.error).toBeNull();
        await openAs(page, "account");
        const start = page.getByRole("button", { name: "Take the tour" });
        await start.click();
        const guide = page.getByRole("complementary", { name: "Tour" });
        await expect(guide).toContainText("Pick a student");
        await expect(page.getByText(/class/i)).toHaveCount(0);
        const leo = page.getByRole("button", { name: /Leo Martinez/ });
        await leo.click();
        await expect(guide).toContainText("Tick a weak spot");
        // the list and the homework are on the screen at once where there is room
        if (page.viewportSize()!.width < 960) {
          await expect(leo).toBeHidden();
          await page.goBack();
          await expect(guide).toContainText("Pick a student");
          await expect(leo).toBeVisible();
        }
        await page.goBack();
        await expect(guide).toBeHidden();
        await expect(start).toBeVisible();
        await expect(page).toHaveURL(/page=account/);
      });

      test("after Back, what is pressed opens", async ({ page }) => {
        await sessionsAre({ who: ONE, start: at(-1, 10) }, { who: ONE, start: at(-2, 10) });
        await openAs(page, "statuses");
        const rows = page.getByRole("region", { name: "Statuses" }).getByRole("button", {
          name: ONE,
        });
        const words = page.getByRole("textbox", { name: "Status", exact: true });
        await expect(rows).toHaveCount(2);
        // the second time is from a page come back to
        for (const n of [0, 1, 0]) {
          await rows.nth(n).click();
          await expect(words).toBeVisible();
          await page.goBack();
          await expect(rows).toHaveCount(2);
        }
        await page.goForward();
        await expect(words).toBeVisible();
      });

      test("Back in Write your own goes one step, and keeps the ticks", async ({ page }) => {
        await sessionsAre();
        await openAs(page, "account");
        await openAs(page, "homework");
        const title = page.getByRole("heading", { name: "Write your own" });
        await page.getByRole("button", { name: "Write your own" }).click();
        await expect(title).toBeVisible();
        // the first is "All students"
        const ticks = page.getByRole("checkbox");
        await ticks.nth(1).click();
        await ticks.nth(2).click();
        const on = page.getByRole("button", { name: "Homework for 2 students" });
        // both are on the screen at once where there is room
        if (page.viewportSize()!.width < 960) {
          await on.click();
          await expect(ticks.first()).toBeHidden();
          await page.goBack();
          await expect(title).toBeVisible();
          await expect(on).toBeVisible();
        }
        await page.goBack();
        await expect(title).toBeHidden();
        await expect(page).toHaveURL(/page=homework/);
      });

      test("a status keeps the address, and says what stops it", async ({ page }) => {
        await sessionsAre({ who: ONE, start: at(-1, 10) });
        await openAs(page, "statuses");
        const row = page.getByRole("region", { name: "Statuses" }).getByRole("button", {
          name: ONE,
        });
        await row.click();
        const words = page.getByRole("textbox", { name: "Status", exact: true });
        await expect(words).toHaveValue(/\S/);
        const email = page.getByLabel("Parents' email");
        await expect(email, "the site has email on (RESEND_API_KEY)").toBeVisible();
        const send = page.getByRole("button", { name: /^Send/ });

        const why = page.getByText("Add the parents' email to send this.");
        await expect.soft(why).toBeVisible();
        await expect(send).toBeDisabled();
        if (await why.isVisible()) {
          const [said, button] = [await why.boundingBox(), await send.boundingBox()];
          expect(said!.y + said!.height).toBeLessThanOrEqual(button!.y + 1);
        }
        await email.fill("parent@");
        await expect.soft(page.getByText("Check the parents' email to send this.")).toBeVisible();
        await expect(send).toBeDisabled();
        await email.fill("parent@example.test");
        await expect(send).toBeEnabled();

        await page.getByRole("button", { name: "Back to Statuses" }).click();
        await row.click();
        await expect.soft(email).toHaveValue("parent@example.test");

        const full = page.getByText("This is full at 3,800 characters.");
        await expect(full).toBeHidden();
        await words.fill("a".repeat(3800));
        await expect.soft(full).toBeVisible();
      });

      test("Tab goes through the skills found and on past them", async ({ page }) => {
        await sessionsAre();
        await openAs(page, "students");
        await page.getByRole("button", { name: ONE }).click();
        const lesson = page.getByRole("region", { name: "Next lesson" });
        const field = lesson.getByRole("searchbox");
        await field.fill("equations");
        const found = lesson.getByRole("button", { name: /equations/i });
        await expect(found.first()).toBeVisible();
        const many = await found.count();
        await field.focus();
        for (let i = 0; i < many; i++) await page.keyboard.press("Tab");
        await expect(found.last()).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(found.first()).toBeHidden();
        // on a control after the field, not back on the heading over it
        const past = await field.evaluate((el) => {
          const at = document.activeElement!;
          const after = el.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING;
          return at.matches("button, a, input, textarea") && !!after;
        });
        expect(past).toBe(true);
      });

      test("a student who is away is still found", async ({ page, hasTouch }) => {
        await sessionsAre();
        await openAs(page, "homework");
        // typed without the mark on the name, as most people would
        const find = page.getByRole("searchbox", { name: "Find a student" });
        const list = page.getByRole("region", { name: "Assignments" });
        await expect(list).toBeVisible({ timeout: 30_000 });
        await find.fill("zoe");
        await expect(list.getByText(ONE)).toBeHidden();
        await expect.soft(list.getByText(AWAY)).toBeVisible();
        await expect.soft(list.getByText(/^Away until /)).toBeVisible();

        const menu = page.getByRole("navigation", { name: "Tutor portal" });
        // on a desktop on its picture: the rest of the menu lies under the page until the mouse is on it
        const picture = hasTouch ? {} : { position: { x: 20, y: 20 } };
        await menu.getByRole("button", { name: "Students" }).click(picture);
        await expect(page).toHaveURL(/page=students/);
        // Homework has the same search, and is on show until Students takes its place
        await expect(list).toBeHidden();
        await expect(page.getByRole("button", { name: ONE })).toBeVisible();
        await find.fill("zoe");
        await expect(page.getByRole("button", { name: ONE })).toBeHidden();
        await expect.soft(page.getByRole("button", { name: AWAY })).toBeVisible();
      });

      test("a session canceled on another page goes from this one", async ({ page, context }) => {
        await sessionsAre({ who: ONE, start: at(-1, 10) });
        const other = await context.newPage();
        for (const p of [page, other]) {
          await openAs(p, "schedule");
          await toYesterday(p);
          // both have the question open before either answers it
          await cardOf(p, ONE).click();
          await p.getByRole("button", { name: "Cancel session" }).click();
          await expect(p.getByRole("button", { name: "Keep session" })).toBeVisible();
        }
        await other.getByRole("button", { name: "Cancel session" }).click();
        await expect(cardOf(other, ONE)).toHaveCount(0);

        await page.bringToFront();
        await page.getByRole("button", { name: "Cancel session" }).click();
        await expect(page.getByText("That session wasn't found.")).toBeVisible();
        await closeBox(page, page.getByRole("dialog", { name: ONE }));
        await expect(cardOf(page, ONE)).toHaveCount(0);
      });
    });

  test.describe("the narrowest phone", () => {
    test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });

    test("the days and a long name are read whole", async ({ page }) => {
      const held = at(-1, 10);
      await sessionsAre({ who: LONG, start: held }, { who: LONG, start: at(1, 17) });
      await openAs(page, "statuses");
      const row = page.getByRole("region", { name: "Statuses" }).getByRole("button", {
        name: LONG,
      });
      await expect(row).toBeVisible();
      expect.soft(await howShown(row, shortDay(held))).toBe("whole");
      expect(await sideways(page), "Statuses").toBeLessThanOrEqual(1);

      const menu = page.getByRole("navigation", { name: "Tutor portal" });
      await menu.getByRole("button", { name: "Today" }).click();
      const banner = page.getByRole("region", { name: `Next: ${LONG}` });
      await expect(banner).toBeVisible();
      expect.soft(await howShown(banner, "Tomorrow, 5:00 PM")).toBe("whole");
      expect.soft(await broken(banner.getByRole("heading"))).toEqual([]);
      expect(await sideways(page), "Today").toBeLessThanOrEqual(1);
    });
  });
});
