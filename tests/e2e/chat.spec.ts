import {
  expect as soon,
  test,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { isLocalDatabaseUrl } from "@/lib/dev/local-database";
import { UNCHECKED } from "@/lib/moderation/unchecked";

// A class chat as a student and their tutor use it, on a computer, a tablet and a phone held both ways:
//   - opened with photos in it, it ends at the newest message, also once the photos have loaded
//   - someone who has scrolled up to read is left there when another person writes, and not when they write
//   - after a reload what didn't send is there, each message by itself, and the words begun are in the box; never
//     for another person in the same tab
//   - with room for two, the chat left open is the one open after a reload, never the class's in its place
//   - the box is clear of the menu, takes a new line, and says when a message is full
//   - Your questions has a Close that can be seen
//   - by the keyboard alone the messages are one Tab stop, and reacting and replying never lose the focus
//   - a long chat is read back to its first message, and what is being read doesn't move as more comes in
//   - a message, a reaction and a reply each arrive once, in order, on the other side
//
// Every message is checked by a moderation model before it is kept, and CI has no key for one. So the browser's
// own send is answered here, and the message is put in the database as the server puts one the check let
// through. All else is the real thing: reading, reacting, and both people's pages.
//
// The class, its tutor and its two students are this file's own, made here and taken away after. It writes only
// to a local database (localhost or 127.0.0.1).

// a busy server is slow, not broken
const expect = soon.configure({ timeout: 30_000 });
test.describe.configure({ timeout: 360_000 });

const DB = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const CLASS = "E2E Chat Class";
const COHORT = "0de00000-0000-4000-8000-0000000c4a70";
const CHANNEL = "0de00000-0000-4000-8000-0000000c4a71";
const PEOPLE = {
  tutor: { clerk: "dev_seed_e2e_chat_tutor", first: "Tess", last: "Teacher", role: "tutor" },
  student: { clerk: "dev_seed_e2e_chat_student", first: "Stan", last: "Learner", role: "student" },
  mate: { clerk: "dev_seed_e2e_chat_mate", first: "Mona", last: "Mate", role: "student" },
} as const;
type Who = keyof typeof PEOPLE;
const shown = (who: Who) => `${PEOPLE[who].first} ${PEOPLE[who].last[0]}.`;
/** Their ids in the database. */
const ids = {} as Record<Who, string>;

async function rest(method: string, path: string, body?: unknown, prefer = "return=minimal") {
  const res = await fetch(`${DB}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      Prefer: prefer,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? (JSON.parse(text) as { id: string }[]) : [];
}
const upsert = (path: string, body: unknown) =>
  rest("POST", path, body, "return=representation,resolution=merge-duplicates");

type Row = { text: string; at?: number; replyTo?: string };
let made = 0;
/** Puts messages in the class chat as the server keeps one that has passed the check. Gives back their ids. */
async function say(who: Who, rows: Row[]) {
  const kept = await rest(
    "POST",
    "chat_messages",
    rows.map((r) => ({
      slack_message_ts: `e2e-${Date.now()}-${made++}`,
      channel_id: CHANNEL,
      sender_id: ids[who],
      display_name_override: shown(who),
      message_type: "cohort_message",
      content: r.text,
      parent_message_id: r.replyTo ?? null,
      moderation_status: "approved",
      cohort_label: CLASS,
      created_at: new Date(r.at ?? Date.now()).toISOString(),
    })),
    "return=representation"
  );
  return kept.map((k) => k.id);
}

/** Lines of the classmate's, a minute apart, then `more`. Forty are longer than any of the screens. */
const fill = (lines = 40, more: string[] = []) => {
  const texts = [...Array.from({ length: lines }, (_, i) => `Line ${i + 1}`), ...more];
  const start = Date.now() - (texts.length + 1) * 60_000;
  return say(
    "mate",
    texts.map((text, i) => ({ text, at: start + i * 60_000 }))
  );
};
const LAST = "Line 40";

test.skip(!isLocalDatabaseUrl(DB) || !KEY, "writes only to a local database");
// a page kept by the service worker would answer in place of this file's own routes
test.use({ serviceWorkers: "block" });

test.beforeAll(async () => {
  const before = new Date(Date.now() - 30 * 86_400_000).toISOString();
  for (const who of Object.keys(PEOPLE) as Who[]) {
    const p = PEOPLE[who];
    const [user] = await upsert("users?on_conflict=clerk_id", {
      clerk_id: p.clerk,
      email: `${p.clerk}@karman.local`,
      first_name: p.first,
      last_name: p.last,
      role: p.role,
      onboarding_completed_at: before,
    });
    ids[who] = user!.id;
    if (p.role === "tutor") {
      await upsert("tutor_settings?on_conflict=tutor_user_id", {
        tutor_user_id: user!.id,
        tour_offered_at: before,
        tour_seen_at: before,
      });
      continue;
    }
    await upsert("student_settings?on_conflict=user_id", {
      user_id: user!.id,
      welcomed_at: before,
      // on the account: the browser remembers the tour for one person only
      prefs: { tourDone: true },
    });
    await upsert("subscriptions?on_conflict=stripe_subscription_id", {
      user_id: p.clerk,
      stripe_subscription_id: `sub_${p.clerk}`,
      stripe_customer_id: `cus_${p.clerk}`,
      status: "active",
      plan_id: "pro",
      billing_term: "month",
      current_period_end: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      created_at: before,
    });
  }
  // its seats and its chat go with it
  await rest("DELETE", `cohorts?id=eq.${COHORT}`);
  await rest("POST", "cohorts", {
    id: COHORT,
    name: CLASS,
    tier: "small_group",
    sat_date: "2026-11-07", // scripts/seed-dev.mjs
    tutor_user_id: ids.tutor,
    max_size: 5,
    status: "active",
  });
  await rest(
    "POST",
    "cohort_members",
    (["student", "mate"] as const).map((who) => ({ cohort_id: COHORT, user_id: ids[who] }))
  );
  await rest("POST", "chat_channels", {
    id: CHANNEL,
    slack_channel_id: "e2e-chat-class",
    cohort_id: COHORT,
    channel_type: "cohort_chat",
    display_name: CLASS,
  });
});
test.beforeEach(async () => {
  await rest("DELETE", `chat_messages?channel_id=eq.${CHANNEL}`);
});
test.afterEach(({ context }) => context.unrouteAll({ behavior: "ignoreErrors" }));
test.afterAll(async () => {
  await rest("DELETE", `cohorts?id=eq.${COHORT}`);
  for (const { clerk } of Object.values(PEOPLE)) {
    await rest("DELETE", `subscriptions?user_id=eq.${clerk}`);
    await rest("DELETE", `users?clerk_id=eq.${clerk}`);
  }
});

/** Makes this browser ready for a chat. What is sent from it is kept as if the check had let it through; "lost", it
 *  gets no answer; "real", it goes to the server. */
async function prepare(
  context: BrowserContext,
  who: Who,
  sends: "kept" | "lost" | "real" = "kept"
) {
  // each load of the page waits four seconds for a sign-in script that never comes here: made short
  await context.addInitScript(() => {
    const later = window.setTimeout.bind(window);
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) =>
      later(run, ms === 4000 ? 50 : ms, ...rest)) as typeof window.setTimeout;
  });
  if (sends === "real") return;
  await context.route("**/api/chat/send", async (route) => {
    if (sends === "lost") return route.abort("internetdisconnected");
    const body = route.request().postDataJSON() as { content: string; parentMessageId?: string };
    const [id] = await say(who, [{ text: body.content, replyTo: body.parentMessageId }]);
    await route.fulfill({ status: 201, json: { message: { id } } });
  });
}

/** Signs in as `who` and opens the class chat. */
async function openChat(page: Page, who: Who): Promise<Locator> {
  const to = PEOPLE[who].role === "tutor" ? "/tutor?page=chat" : "/dashboard/student?page=chat";
  await page.goto(`/dev/as?who=${PEOPLE[who].clerk}&to=${encodeURIComponent(to)}`, {
    // not "load", which waits for the photos too
    waitUntil: "domcontentloaded",
  });
  return intoClass(page);
}
/** From the list of chats into the class's. On a phone a chat left open is open again after a reload. */
async function intoClass(page: Page): Promise<Locator> {
  const chat = page.getByRole("region", { name: CLASS });
  const row = page.getByRole("button", { name: new RegExp(CLASS) }).first();
  // the first build of a portal can take minutes under next dev on a busy machine
  await expect(chat.or(row).first()).toBeVisible({ timeout: 150_000 });
  if (!(await chat.isVisible())) await row.click();
  // connected: until then nothing can be sent, and there is one Tab stop less
  await expect(chat.getByRole("button", { name: "Send a photo" })).toBeEnabled();
  return chat;
}

/** How much of the page is below the window. */
const tooTall = (page: Page) =>
  page.evaluate(() => document.scrollingElement!.scrollHeight - window.innerHeight);

const box = (chat: Locator) => chat.getByRole("textbox", { name: "Message" });
/** Sends what is in the box, once the page is connected: until then Enter leaves the words there. */
async function send(chat: Locator) {
  await expect(chat.getByRole("button", { name: "Send", exact: true })).toBeEnabled();
  await box(chat).press("Enter");
}
async function write(chat: Locator, words: string) {
  await box(chat).fill(words);
  await send(chat);
}
/** The message with these words, whoever wrote it. */
const bubble = (chat: Locator, words: string) =>
  chat.getByRole("button", { name: new RegExp(`: ${words}$`) });

/** Where the messages stand, once the browser has drawn what it was last given; `to` moves them there first. */
const stands = (chat: Locator, to?: number) =>
  chat.evaluate(async (el, to) => {
    const flow = [...el.querySelectorAll("div")].find((d) =>
      ["auto", "scroll"].includes(getComputedStyle(d).overflowY)
    )!;
    if (to !== undefined) flow.scrollTop = to;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return {
      top: flow.scrollTop,
      left: flow.scrollHeight - flow.clientHeight - flow.scrollTop,
    };
  }, to);

for (const at of [
  { name: "a computer", width: 1440, height: 900, touch: false },
  { name: "a tablet", width: 820, height: 1180, touch: true },
  { name: "a phone", width: 390, height: 844, touch: true },
  { name: "a phone on its side", width: 844, height: 390, touch: true },
])
  test.describe(`Chat on ${at.name}`, () => {
    test.use({
      viewport: { width: at.width, height: at.height },
      hasTouch: at.touch,
      isMobile: at.touch,
    });

    test("opens at the newest message, and is there once its photos have loaded", async ({
      page,
      context,
    }) => {
      await fill(40, ["Photo 1", "Photo 2", "The newest"]);
      // two of the messages get a photo each, which comes when it is let in
      const letIn: (() => void)[] = [];
      const allowed = [0, 1].map((i) => new Promise<void>((go) => (letIn[i] = go)));
      await context.route("**/api/chat/messages?*", async (route) => {
        const res = await route.fetch();
        const body = (await res.json()) as {
          messages: { content: string; media_urls: string[] }[];
        };
        for (const m of body.messages) {
          const n = /^Photo (\d)$/.exec(m.content)?.[1];
          if (n) m.media_urls = [`/e2e-chat-photo-${n}`];
        }
        await route.fulfill({ response: res, json: body });
      });
      await context.route("**/e2e-chat-photo-*", async (route) => {
        await allowed[Number(route.request().url().at(-1)) - 1];
        await route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="240"><path fill="#888" d="M0 0h220v240H0z"/></svg>',
        });
      });
      await prepare(context, "student");
      const chat = await openChat(page, "student");
      await expect(bubble(chat, "The newest")).toBeInViewport();
      for (const i of [0, 1]) {
        letIn[i]!();
        await expect(chat.locator("img").nth(i)).toHaveJSProperty("naturalWidth", 220);
      }
      await expect(bubble(chat, "The newest")).toBeInViewport({ ratio: 1 });
      expect((await stands(chat)).left).toBeLessThanOrEqual(1);
    });

    test("leaves a reader where they are when another writes, and not when they write", async ({
      page,
      context,
    }) => {
      await fill();
      await prepare(context, "student");
      const chat = await openChat(page, "student");
      await expect(bubble(chat, LAST)).toBeInViewport();
      expect((await stands(chat, 0)).top).toBe(0);
      await say("mate", [{ text: "Anyone there" }]);
      await expect(bubble(chat, "Anyone there")).toBeAttached();
      expect((await stands(chat)).top).toBe(0);
      await expect(bubble(chat, "Line 1")).toBeInViewport();

      await write(chat, "I am");
      await expect(bubble(chat, "I am")).toBeInViewport();
    });

    test("gives back what didn't send after a reload, and to no one else", async ({
      page,
      context,
    }) => {
      await fill();
      await prepare(context, "student", "lost");
      let chat = await openChat(page, "student");
      await expect(bubble(chat, LAST)).toBeVisible();
      await context.setOffline(true);
      const lost = chat.getByText(/You're offline|That didn't send/);
      await write(chat, "Written on the bus");
      await expect(lost).toHaveCount(1);
      await write(chat, "And at the stop");
      await expect(lost).toHaveCount(2);
      await expect(box(chat)).toHaveValue("");
      await box(chat).fill("Half a thou");
      await context.setOffline(false);

      await page.reload({ waitUntil: "domcontentloaded" });
      chat = await intoClass(page);
      await expect(bubble(chat, "Written on the bus, Not sent")).toHaveCount(1);
      await expect(bubble(chat, "And at the stop, Not sent")).toHaveCount(1);
      await expect(chat.getByRole("button", { name: "Send again" })).toHaveCount(2);
      await expect(box(chat)).toHaveValue("Half a thou");

      // another person signs in, in this same tab
      chat = await openChat(page, "mate");
      await expect(bubble(chat, LAST)).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => JSON.stringify({ ...sessionStorage })))
        .not.toMatch(/Written on the bus|And at the stop|Half a thou/);
      await expect(bubble(chat, "Written on the bus, Not sent")).toHaveCount(0);
      await expect(box(chat)).toHaveValue("");
    });

    test("has a box clear of the menu, that takes lines and says when it is full, and questions that close", async ({
      page,
      context,
    }) => {
      await fill();
      await prepare(context, "student");
      const chat = await openChat(page, "student");
      await expect(bubble(chat, LAST)).toBeInViewport();

      // soft, so that one part that fails doesn't hide the rest
      await test.step("the page is no taller than the window", async () =>
        expect.soft(await tooTall(page)).toBeLessThanOrEqual(0));
      await test.step("the box is clear of the menu", async () => {
        const field = (await box(chat).boundingBox())!;
        const menu = (await page
          .getByRole("navigation", { name: "Portal", exact: true })
          .boundingBox())!;
        const apart =
          field.y + field.height <= menu.y ||
          menu.y + menu.height <= field.y ||
          field.x + field.width <= menu.x ||
          menu.x + menu.width <= field.x;
        expect.soft(apart, `box ${JSON.stringify(field)}, menu ${JSON.stringify(menu)}`).toBe(true);
        // and on a phone on its side nothing stands empty between them
        if (at.height < 480) expect.soft(menu.y - (field.y + field.height)).toBeLessThan(30);
      });

      await test.step("a full message says so", async () => {
        await box(chat).fill("a".repeat(2001));
        await expect.soft(chat.getByText(/2,000 characters/)).toBeVisible();
      });

      await test.step("it takes lines, and Enter sends them", async () => {
        // on a touch keyboard Enter always sends: lines come by pasting
        if (at.touch) await box(chat).fill("First\nSecond");
        else {
          await box(chat).fill("First");
          await box(chat).press("Shift+Enter");
          await box(chat).pressSequentially("Second");
        }
        await expect.soft(box(chat)).toHaveValue("First\nSecond");
        await send(chat);
        await expect(box(chat)).toHaveValue("");
        await expect.soft(bubble(chat, "First Second")).toHaveCount(1);
        const lines = bubble(chat, "First Second").evaluateAll((all) =>
          all.map((b) => (b as HTMLElement).innerText.trim())
        );
        expect.soft(await lines).toEqual(["First\nSecond"]);
      });

      await test.step("Your questions closes", async () => {
        await chat.getByRole("button", { name: "Bring a question" }).click();
        const questions = page.getByRole("dialog", { name: "Your questions" });
        const close = questions.getByRole("button", { name: "Close" });
        await expect(close).toBeVisible();
        // once the questions have come up: they grow a little as they do
        await expect
          .poll(async () => (await close.boundingBox())?.width, {
            message: "a Close that can be seen",
          })
          .toBeGreaterThanOrEqual(36);
        await close.click();
        await expect(questions).toBeHidden();
      });
    });
  });

test.describe("A tutor's Chat on a computer", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("has the private chat that was open open again after a reload", async ({
    page,
    context,
  }) => {
    await fill();
    await prepare(context, "tutor");
    await openChat(page, "tutor");
    expect.soft(await tooTall(page)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "New chat" }).click();
    // by key: a press by mouse this soon, at the place of the last one, counts as its second (secondTap.ts)
    await page.getByRole("button", { name: /Stan/ }).last().press("Enter");
    const own = page.getByRole("region", { name: /^Stan/ });
    await expect(own).toBeVisible();

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(own).toBeVisible({ timeout: 150_000 });
    await expect(box(own)).toBeVisible();
    await expect(page.getByRole("region", { name: CLASS })).toHaveCount(0);
  });
});

test.describe("Chat by the keyboard alone", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  /** The class chat, open, and what the keyboard goes to in it. */
  async function open(page: Page, context: BrowserContext) {
    await fill();
    await prepare(context, "student");
    const chat = await openChat(page, "student");
    const last = bubble(chat, LAST);
    await expect(last).toBeInViewport();
    return {
      chat,
      last,
      first: bubble(chat, "Line 1"),
      bar: chat.getByRole("group", { name: "React or reply" }),
      keys: page.keyboard,
    };
  }

  test("opened from the list, its box has the focus", async ({ page, context }) => {
    const { chat } = await open(page, context);
    await page
      .getByRole("region", { name: "Chats" })
      .getByRole("button", { name: new RegExp(CLASS) })
      .press("Enter");
    await expect(box(chat)).toBeFocused();
  });

  test("its messages are one Tab stop, and the arrows go between them", async ({
    page,
    context,
  }) => {
    const { chat, first, last, keys } = await open(page, context);
    // from the oldest message: the photo, the question, and then the box
    await first.focus();
    for (let i = 0; i < 3; i++) await keys.press("Tab");
    await expect(box(chat)).toBeFocused();
    await last.focus();
    await keys.press("ArrowUp");
    await expect(bubble(chat, "Line 39")).toBeFocused();
    await keys.press("End");
    await expect(last).toBeFocused();
    await keys.press("Home");
    await expect(first).toBeFocused();
    await expect(first).toBeInViewport();
    // and back to the one they stood on
    for (let i = 0; i < 3; i++) await keys.press("Tab");
    for (let i = 0; i < 3; i++) await keys.press("Shift+Tab");
    await expect(first).toBeFocused();
  });

  test("Escape closes a message's reactions, and the focus is back on it", async ({
    page,
    context,
  }) => {
    const { last, bar, keys } = await open(page, context);
    await last.press("Enter");
    await keys.press("Tab");
    await expect(bar.getByRole("button", { name: "Thumbs up" })).toBeFocused();
    await keys.press("Escape");
    await expect(bar).toBeHidden();
    await expect(last).toBeFocused();
  });

  test("a reaction is said, and the focus is back on its message", async ({ page, context }) => {
    const { chat, last, bar } = await open(page, context);
    await last.press("Enter");
    await bar.getByRole("button", { name: "Thumbs up" }).press("Enter");
    await expect(last.getByLabel("Thumbs up")).toHaveCount(1);
    await expect.soft(last).toBeFocused();
    await expect.soft(chat.getByText("Thumbs up added")).toBeAttached();
  });

  test("More reactions are all in view, also of the first message, and take the focus", async ({
    page,
    context,
  }) => {
    const { first, bar } = await open(page, context);
    await first.press("Enter");
    await bar.getByRole("button", { name: "More reactions" }).press("Enter");
    const more = bar.getByRole("button", { name: "Yes", exact: true });
    await expect(more).toBeVisible();
    await expect.soft(more).toBeFocused();
    await expect.soft(bar).toBeInViewport({ ratio: 0.99 });
  });

  test("Reply goes on to the box", async ({ page, context }) => {
    const { chat, last, bar, keys } = await open(page, context);
    await last.press("Enter");
    await bar.getByRole("button", { name: "Reply" }).press("Enter");
    await expect(box(chat)).toBeFocused();
    await keys.type("Will do");
    await send(chat);
    await expect(bubble(chat, "Will do")).toBeInViewport();
    await expect(chat.getByText(`${shown("mate")}: ${LAST}`, { exact: true })).toHaveCount(1);
  });
});

test.describe("A long chat on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("is read back to its first message, and what is being read doesn't move", async ({
    page,
    context,
  }) => {
    await fill(300);
    await prepare(context, "student");
    const chat = await openChat(page, "student");
    await expect(bubble(chat, "Line 300")).toBeInViewport();
    // eighty at a time (chatLive.ts)
    for (const [first, next] of [
      [221, 141],
      [141, 61],
      [61, 1],
    ] as const) {
      await expect(bubble(chat, `Line ${first}`)).toBeAttached();
      await expect(bubble(chat, `Line ${next}`)).toHaveCount(0);
      // moved near the top, and in the same moment, before more can come, where a message there stands
      const words = `Line ${first + 6}`;
      const was = await chat.evaluate((el, words) => {
        const flow = [...el.querySelectorAll("div")].find((d) =>
          ["auto", "scroll"].includes(getComputedStyle(d).overflowY)
        )!;
        flow.scrollTop = 100;
        return [...flow.querySelectorAll("button")]
          .find((b) => b.getAttribute("aria-label")?.endsWith(`: ${words}`))!
          .getBoundingClientRect().top;
      }, words);
      await expect(bubble(chat, `Line ${next}`)).toBeAttached();
      await expect(chat.getByText("Loading", { exact: true })).toHaveCount(0);
      await stands(chat);
      const now = (await bubble(chat, words).boundingBox())!.y;
      expect(Math.abs(now - was), `${words} moved`).toBeLessThanOrEqual(1);
    }
    // all of it, each once, in order
    const said = await chat
      .getByRole("button", { name: /: Line \d+$/ })
      .evaluateAll((all) => all.map((b) => Number(/\d+$/.exec(b.getAttribute("aria-label")!)![0])));
    expect(said).toEqual(Array.from({ length: 300 }, (_, i) => i + 1));
  });
});

test("a tutor's message, a student's reaction and their reply arrive once each, in order", async ({
  browser,
}) => {
  const contexts = await Promise.all([
    browser.newContext({ viewport: { width: 1440, height: 900 } }),
    browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
  ]);
  try {
    await prepare(contexts[0], "tutor");
    await prepare(contexts[1], "student");
    const tutor = await openChat(await contexts[0].newPage(), "tutor");
    const student = await openChat(await contexts[1].newPage(), "student");

    await write(tutor, "Bring your book");
    const asked = bubble(student, "Bring your book");
    await expect(asked).toBeVisible();

    await asked.click();
    await student
      .getByRole("group", { name: "React or reply" })
      .getByRole("button", { name: "Thumbs up" })
      .click();
    await expect(bubble(tutor, "Bring your book").getByLabel("Thumbs up")).toHaveCount(1);

    await asked.click();
    await student.getByRole("button", { name: "Reply", exact: true }).click();
    await write(student, "Will do");
    await expect(bubble(tutor, "Will do")).toBeVisible();

    for (const [chat, quote] of [
      [tutor, "You: Bring your book"],
      [student, `${shown("tutor")}: Bring your book`],
    ] as const) {
      await expect(bubble(chat, "(Bring your book|Will do)")).toHaveText([
        "Bring your book",
        "Will do",
      ]);
      await expect(chat.getByText(quote, { exact: true })).toHaveCount(1);
      await expect(bubble(chat, "Bring your book").getByLabel("Thumbs up")).toHaveCount(1);
    }
  } finally {
    for (const c of contexts) {
      await c.unrouteAll({ behavior: "ignoreErrors" });
      await c.close();
    }
  }
});

// The server's own send, without an outside service: a phone number is stopped by the word list before any model
// is asked, and with no model to ask an ordinary message is not kept as sent.
test("what is sent goes through the server's check", async ({ page, context }) => {
  await prepare(context, "student", "real");
  const chat = await openChat(page, "student");
  const answerTo = async (words: string) => {
    const answer = page.waitForResponse("**/api/chat/send");
    await write(chat, words);
    return (await answer).status();
  };
  const kept = async (words: string) =>
    (await rest(
      "GET",
      `chat_messages?channel_id=eq.${CHANNEL}&content=eq.${encodeURIComponent(words)}&select=id,moderation_status`
    )) as unknown as { moderation_status: string }[];

  const number = "Call me at 312-555-0142";
  expect(await answerTo(number)).toBe(400);
  await expect(chat.getByRole("button", { name: `You: ${number}, Not sent` })).toBeVisible();
  expect((await kept(number)).map((m) => m.moderation_status)).toEqual(["rejected"]);

  const plain = "See you on Tuesday";
  if ((await answerTo(plain)) === 201) {
    await expect(chat.getByText("Delivered", { exact: true })).toBeVisible();
    expect((await kept(plain)).map((m) => m.moderation_status)).toEqual(["approved"]);
  } else {
    await expect(chat.getByText(UNCHECKED)).toBeVisible();
    expect((await kept(plain)).map((m) => m.moderation_status)).toEqual(["rejected"]);
  }
});
