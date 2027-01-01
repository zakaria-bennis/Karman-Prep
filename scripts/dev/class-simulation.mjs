#!/usr/bin/env node
// Puts one real account into a made-up Cohort class, so its owner can see the student portal as a
// Cohort student would: five fake classmates, a fake tutor, eighteen classes, homework and a class chat.
// Everything it makes is marked: fake people have a clerk_id starting dev_seed_sim_, the class and its
// plan are named "simulation". --undo removes all of it and puts the account back as it was.
//
// Usage:
//   node --env-file=.env.local scripts/dev/class-simulation.mjs --email <account email>
//   node --env-file=.env.local scripts/dev/class-simulation.mjs --email <account email> --undo
//
// What it guards against (all found by reading the send paths, 2026-12-18):
//   - the daily "class not set up" email to the admin: the class is made already set up
//   - real Slack channels: the Chat page makes them for a class that has none, so the class gets
//     stand-in channel rows. A message SENT to the class chat therefore fails; reading works.
//   - revenue and payouts: the plan is an admin grant (never a purchase), the tutor has no payout
//     account, and classes carry no tutor hours
//   - the questionnaire: a taught plan sends an account that never finished onboarding to it, and
//     submitting that places a student for real. The account is marked onboarded; --undo reverts it.
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const args = process.argv.slice(2);
const email = args[args.indexOf("--email") + 1];
const undoOnly = args.includes("--undo");
if (!URL_ || !KEY || !args.includes("--email") || !email) {
  console.error(
    "Usage: node --env-file=.env.local scripts/dev/class-simulation.mjs --email <email> [--undo]"
  );
  process.exit(1);
}

async function sb(path, init = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers ?? {}),
    },
  });
  const body = await res.text();
  if (!res.ok)
    throw new Error(`${init.method ?? "GET"} ${path.split("?")[0]} → ${res.status}: ${body}`);
  return body ? JSON.parse(body) : null;
}
const post = (table, rows) => sb(table, { method: "POST", body: JSON.stringify(rows) });
const patch = (path, row) => sb(path, { method: "PATCH", body: JSON.stringify(row) });
const del = (path) => sb(path, { method: "DELETE" });
const inList = (ids) => `in.(${ids.map((id) => `"${id}"`).join(",")})`;

const CLASS_NAME = "March SAT class (simulation)";
const GRANT_REF = "class-simulation";
/** Kept on the grant, so --undo knows whether it was this script that marked the account onboarded. */
const GRANT_REF_ONBOARDED = "class-simulation:marked-onboarded";
const TUTOR = { key: "tutor", first: "Daniel", last: "Reyes" };
const MATES = [
  { key: "mate_1", first: "Amara", last: "Okafor" },
  { key: "mate_2", first: "Leo", last: "Martinez" },
  { key: "mate_3", first: "Priya", last: "Nair" },
  { key: "mate_4", first: "Ethan", last: "Brooks" },
  { key: "mate_5", first: "Hana", last: "Suzuki" },
];
const clerkOf = (p) => `dev_seed_sim_${p.key}`;
const FAKE_CLERKS = [TUTOR, ...MATES].map(clerkOf);

const DAY = 24 * 60 * 60_000;
const HOUR = 60 * 60_000;
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();

async function undo(me) {
  const fakes = await sb(`users?clerk_id=${inList(FAKE_CLERKS)}&select=id`);
  const fakeIds = fakes.map((u) => u.id);
  const classes = await sb(`cohorts?name=eq.${encodeURIComponent(CLASS_NAME)}&select=id`);
  for (const { id } of classes) {
    const channels = await sb(`chat_channels?cohort_id=eq.${id}&select=id`);
    if (channels.length) {
      await del(`chat_messages?channel_id=${inList(channels.map((c) => c.id))}`);
      await del(`chat_channels?cohort_id=eq.${id}`);
    }
    await del(`direct_messages?cohort_id=eq.${id}`);
    await del(`sessions?cohort_id=eq.${id}`);
    await del(`cohort_homework?cohort_id=eq.${id}`);
    await del(`cohort_members?cohort_id=eq.${id}`);
    await del(`cohorts?id=eq.${id}`);
  }
  if (fakeIds.length) {
    await del(`direct_messages?sender_id=${inList(fakeIds)}`);
    await del(`direct_messages?recipient_id=${inList(fakeIds)}`);
    await del(`users?id=${inList(fakeIds)}`);
  }
  const grants = await del(
    `plan_grants?user_id=eq.${me.clerk_id}&source=eq.admin&source_ref=like.${GRANT_REF}*`
  );
  if (grants.some((g) => g.source_ref === GRANT_REF_ONBOARDED))
    await patch(`users?id=eq.${me.id}`, { onboarding_completed_at: null });
  return classes.length + fakeIds.length + grants.length;
}

async function main() {
  const account = () =>
    sb(
      `users?email=eq.${encodeURIComponent(email)}&select=id,clerk_id,first_name,role,onboarding_completed_at`
    ).then((rows) => rows[0]);
  let me = await account();
  if (!me) throw new Error("No account with that email.");
  if (me.role !== "student" && me.role !== "admin")
    throw new Error(
      `That account is a ${me.role}: only a student or admin sees the student portal.`
    );

  const removed = await undo(me);
  if (undoOnly) {
    console.log(removed ? "✓ Simulation removed." : "Nothing to remove.");
    return;
  }
  me = await account(); // the undo may have put its onboarding back
  const other = await sb(`cohort_members?user_id=eq.${me.id}&left_at=is.null&select=cohort_id`);
  if (other.length) throw new Error("That account is already in a real class. Nothing changed.");

  // The class's SAT: the next official date at least four weeks out (the class must not read as ended).
  const [sat] = await sb(
    `sat_dates?test_date=gte.${iso(now + 28 * DAY).slice(0, 10)}&select=test_date&order=test_date&limit=1`
  );
  if (!sat) throw new Error("No official SAT date ahead in sat_dates.");

  // People
  const person = (p, role) => ({
    clerk_id: clerkOf(p),
    email: `${p.first}.${p.last}@karman.local`.toLowerCase(),
    first_name: p.first,
    last_name: p.last,
    role,
    onboarding_completed_at: iso(now - 10 * DAY),
    time_zone: "America/Chicago",
    hs_year: role === "student" ? "junior" : null,
    sat_test_date: role === "student" ? sat.test_date : null,
  });
  const made = await post("users", [
    person(TUTOR, "tutor"),
    ...MATES.map((m) => person(m, "student")),
  ]);
  const idOf = (p) => made.find((u) => u.clerk_id === clerkOf(p)).id;
  const tutorId = idOf(TUTOR);

  // The class, already set up (see the header)
  const [cohort] = await post("cohorts", {
    name: CLASS_NAME,
    tier: "small_group",
    sat_date: sat.test_date,
    tutor_user_id: tutorId,
    max_size: 6,
    status: "active",
    current_topic: "Linear equations and transitions",
    setup_completed_at: iso(now),
  });

  // The plan first, then the seat: a seat taken before the plan began reads as "still to place".
  const wasOnboarded = me.onboarding_completed_at !== null;
  await post("plan_grants", {
    user_id: me.clerk_id,
    plan_id: "cohort",
    source: "admin",
    source_ref: wasOnboarded ? GRANT_REF : GRANT_REF_ONBOARDED,
    starts_at: iso(now - 60_000),
  });
  if (!wasOnboarded) await patch(`users?id=eq.${me.id}`, { onboarding_completed_at: iso(now) });
  await post(
    "cohort_members",
    [me.id, ...MATES.map(idOf)].map((user_id) => ({
      cohort_id: cohort.id,
      user_id,
      joined_at: iso(now),
    }))
  );

  // Eighteen classes: Tuesdays and Thursdays at 7 pm Central, the first on this week's Tuesday.
  const today = new Date(now);
  const tuesday = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate() - ((today.getUTCDay() + 5) % 7)
  );
  const sessions = Array.from({ length: 9 }, (_, week) => [0, 2].map((d) => d + 7 * week))
    .flat()
    .map((plus) => {
      const start = tuesday + (plus + 1) * DAY + HOUR; // 01:00 UTC the next day = 7 pm Central
      const past = start + HOUR < now;
      return {
        tutor_id: tutorId,
        cohort_id: cohort.id,
        scheduled_start: iso(start),
        scheduled_end: iso(start + HOUR),
        status: past ? "completed" : "scheduled",
        zoom_join_url: "https://zoom.us/j/0000000000",
      };
    });
  await post("sessions", sessions);

  await post(
    "cohort_homework",
    [
      {
        title: "Linear equations: 10-question set",
        body: "Finish before Thursday. Use the hint only after a real try.",
        assigned_at: iso(now - 3 * DAY),
        due_at: iso(now - 1 * DAY),
      },
      {
        title: "Transitions and logical flow",
        body: "Read each explanation, even for the ones you got right.",
        assigned_at: iso(now - 1 * DAY),
        due_at: iso(now + 2 * HOUR), // today, so the Homework page opens on something to do
      },
      {
        title: "Practice test 1",
        body: "One sitting, timed. We go over what the group missed in Tuesday's class.",
        assigned_at: iso(now - 1 * DAY),
        due_at: iso(now + 4 * DAY),
      },
    ].map((h) => ({ ...h, cohort_id: cohort.id, created_by_user_id: tutorId }))
  );

  // Stand-in chat channels (see the header), then a few days of talk.
  const channels = await post("chat_channels", [
    {
      slack_channel_id: `SIM-${cohort.id}-chat`,
      cohort_id: cohort.id,
      channel_type: "cohort_chat",
      display_name: CLASS_NAME,
    },
    {
      slack_channel_id: `SIM-${cohort.id}-qa`,
      cohort_id: cohort.id,
      channel_type: "qa",
      display_name: `${CLASS_NAME} Q&A`,
    },
  ]);
  const chat = channels.find((c) => c.channel_type === "cohort_chat");
  const talk = [
    [
      TUTOR,
      70,
      "Welcome, everyone. Class is Tuesdays and Thursdays at 7 pm Central.",
      "announcement",
    ],
    [MATES[0], 66, "Hi all! Amara here, aiming for 1400."],
    [MATES[1], 65, "Hey, Leo. Math is fine, reading is where I lose points."],
    [MATES[4], 60, "Does the practice test count the breaks in the time?"],
    [TUTOR, 59, "It runs like the real one: a ten minute break between the two sections."],
    [MATES[2], 30, "Number 7 on the linear set got me. I kept solving for x instead of 2x."],
    [MATES[3], 29, "Same. Read the last line of the question twice now."],
    [TUTOR, 26, "Good catch, both of you. We open with that one on Thursday."],
    [TUTOR, 20, "Practice test 1 is posted. One sitting, before Tuesday's class.", "announcement"],
    [MATES[0], 5, "Finished the transitions set. The explanations helped a lot."],
    [MATES[1], 3, "Anyone doing the practice test Saturday morning?"],
    [MATES[4], 2, "I am. 9 am, phone in another room."],
  ];
  await post(
    "chat_messages",
    talk.map(([who, hoursAgo, content, type], i) => ({
      slack_message_ts: `${Math.floor((now - hoursAgo * HOUR) / 1000)}.${String(i).padStart(6, "0")}`,
      channel_id: chat.id,
      sender_id: idOf(who),
      display_name_override: `${who.first} ${who.last[0]}.`,
      message_type: type ?? "cohort_message",
      content,
      moderation_status: "approved",
      cohort_label: CLASS_NAME,
      created_at: iso(now - hoursAgo * HOUR),
    }))
  );
  const name = me.first_name ?? "there";
  await post(
    "direct_messages",
    [
      [
        28,
        `Hi ${name}, Daniel here. I looked at your first set: strong on equations, so we will spend our time on reading.`,
      ],
      [4, "Take practice test 1 in one sitting if you can. I read every result before Tuesday."],
    ].map(([hoursAgo, content]) => ({
      sender_id: tutorId,
      recipient_id: me.id,
      cohort_id: cohort.id,
      content,
      moderation_status: "approved",
      created_at: iso(now - hoursAgo * HOUR),
    }))
  );

  console.log(
    `✓ ${CLASS_NAME}: tutor ${TUTOR.first} ${TUTOR.last}, ${MATES.length} classmates, ${sessions.length} classes, 3 homework posts, ${talk.length} chat messages, 2 private messages. SAT ${sat.test_date}.`
  );
  if (!wasOnboarded) console.log("  · The account was marked onboarded; --undo reverts that.");
}

main().catch((err) => {
  console.error("✗", err.message);
  process.exit(1);
});
