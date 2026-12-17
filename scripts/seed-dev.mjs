#!/usr/bin/env node
// ============================================================
// scripts/seed-dev.mjs — predictable fixtures for local dev.
//
// Pairs with the DEV_IMPERSONATE_CLERK_ID bypass (see
// src/lib/auth/dev-auth.ts). After running this once, you can
// view every meaningful state of the student / parent / tutor /
// admin dashboards just by swapping the env var:
//
//   echo 'DEV_IMPERSONATE_CLERK_ID=dev_seed_student_mid' >> .env.local
//   npm run dev:next
//
// Idempotent: re-running upserts on clerk_id. Safe to call as
// many times as you like; never wipes pre-existing rows.
//
// All seeded clerk_ids are prefixed `dev_seed_` so they're
// trivial to filter / drop later:
//   delete from users where clerk_id like 'dev_seed_%';
//
// Usage: npm run seed:dev
// Requires .env.local with NEXT_PUBLIC_SUPABASE_URL +
// SUPABASE_SERVICE_ROLE_KEY.
// ============================================================

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// ── .env.local loader (no dotenv dep) ──────────────────────
const here = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(here, "..", ".env.local");
try {
  const text = readFileSync(envPath, "utf8");
  for (const line of text.split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    if (process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  console.error("⚠  .env.local not found — relying on already-exported env vars");
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("✗ NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  process.exit(1);
}

// ── Local-database check ───────────────────────────────────
// Personas are seeded wherever .env.local points (unchanged). The fake practice
// questions below are live-shaped rows, so they are only ever written to a local
// or CI Supabase (localhost, 127.0.0.1, [::1] or *.localhost), never to production.
let SEED_HOST = "";
try {
  SEED_HOST = new URL(SUPABASE_URL).hostname;
} catch {
  // unparseable: treated as not local
}
const IS_LOCAL_DB =
  SEED_HOST === "localhost" ||
  SEED_HOST === "127.0.0.1" ||
  SEED_HOST === "[::1]" ||
  SEED_HOST.endsWith(".localhost");

// ── REST helper ────────────────────────────────────────────
async function sb(path, init = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers ?? {}),
    },
  });
  const body = await res.text();
  if (!res.ok) {
    throw new Error(`${init.method ?? "GET"} ${path} → ${res.status}: ${body}`);
  }
  return body ? JSON.parse(body) : null;
}

/** Upsert a users row keyed on clerk_id; return the row's id. */
async function upsertUser(row) {
  const rows = await sb(`users?on_conflict=clerk_id`, {
    method: "POST",
    headers: { Prefer: "return=representation,resolution=merge-duplicates" },
    body: JSON.stringify(row),
  });
  return rows[0].id;
}

/** Upsert subscription. Keyed on stripe_subscription_id which we
 *  fake with the clerk_id so reruns merge instead of inserting. */
async function upsertSubscription(row) {
  await sb(`subscriptions?on_conflict=stripe_subscription_id`, {
    method: "POST",
    headers: { Prefer: "return=representation,resolution=merge-duplicates" },
    body: JSON.stringify(row),
  });
}

/** Mark the portal's one-time welcome as seen (student_settings.welcomed_at), so a test lands on
 *  the student's own first page. The fresh student has not onboarded and gets no row. */
async function markWelcomed(userUuid, at) {
  await sb(`student_settings?on_conflict=user_id`, {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: userUuid, welcomed_at: at }),
  });
}

/** Replace all learn_node_status rows for this user in one go.
 *  Deletes existing (cheap — usually a handful) and inserts the
 *  fresh set. Normalizes every row to the same key shape because
 *  PostgREST bulk-insert requires identical keys across objects. */
async function setLearnStatuses(clerkId, rows) {
  await sb(`learn_node_status?user_id=eq.${encodeURIComponent(clerkId)}`, { method: "DELETE" });
  if (rows.length === 0) return;
  const normalized = rows.map((r) => ({
    user_id: clerkId,
    node_id: r.node_id,
    status: r.status,
    attempts: r.attempts ?? 0,
    best_quiz_score: r.best_quiz_score ?? null,
  }));
  await sb(`learn_node_status`, { method: "POST", body: JSON.stringify(normalized) });
}

/** Upsert a diagnostic_results row keyed on a synthetic id we
 *  derive from (user_id, taken_at) so reruns merge. */
async function upsertDiagnostic(userIdUuid, takenAt, scoreLow, scoreHigh, domainScores) {
  // No natural unique key on diagnostic_results, so delete-and-insert
  // for this (user, taken_at) pair to stay idempotent.
  await sb(
    `diagnostic_results?user_id=eq.${userIdUuid}&taken_at=eq.${encodeURIComponent(takenAt)}`,
    { method: "DELETE" }
  );
  await sb(`diagnostic_results`, {
    method: "POST",
    body: JSON.stringify({
      user_id: userIdUuid,
      taken_at: takenAt,
      score_range_low: scoreLow,
      score_range_high: scoreHigh,
      domain_scores: domainScores,
      weak_concepts: [],
    }),
  });
}

async function upsertParentStudentLink(parentUuid, studentUuid) {
  await sb(
    `parent_student_links?parent_user_id=eq.${parentUuid}&student_user_id=eq.${studentUuid}`,
    { method: "DELETE" }
  );
  await sb(`parent_student_links`, {
    method: "POST",
    body: JSON.stringify({ parent_user_id: parentUuid, student_user_id: studentUuid }),
  });
}

/** Upsert the SAT dates the rest of the seed references. Without
 *  this, `cohorts` inserts fail in CI with a FK violation against
 *  the empty `sat_dates` table (the sync-sat-dates cron isn't run
 *  in the ephemeral CI Supabase stack). Mirrors a subset of
 *  src/lib/sat-dates-static.ts — kept inline so this .mjs script
 *  doesn't need a TS toolchain. */
async function upsertSatDatesForSeed() {
  // `registration_deadline` is NOT NULL in the schema. Real prod
  // values come from the College Board scraper; for the seed we
  // use a plausible placeholder (~30 days before test_date) so
  // the FK + NOT NULL constraints are satisfied without inventing
  // dates that look authoritative.
  const dates = [
    { test_date: "2026-05-02", registration_deadline: "2026-04-17" },
    { test_date: "2026-06-06", registration_deadline: "2026-05-22" },
    { test_date: "2026-08-22", registration_deadline: "2026-08-07" },
    { test_date: "2026-10-03", registration_deadline: "2026-09-18" },
    { test_date: "2026-11-07", registration_deadline: "2026-10-23" }, // referenced by upsertCohort below
    { test_date: "2026-12-05", registration_deadline: "2026-11-20" },
  ];
  for (const d of dates) {
    // Avoid 409s on re-seed: probe first, only POST if absent.
    const existing = await sb(`sat_dates?test_date=eq.${d.test_date}`, { method: "GET" });
    if (existing.length === 0) {
      await sb(`sat_dates`, { method: "POST", body: JSON.stringify(d) });
    }
  }
}

/** Upsert a cohort keyed on (name, tutor_user_id). The combination
 *  is unique enough for fixtures; we'd never seed two cohorts
 *  with the same name + tutor in practice. */
async function upsertCohort(row) {
  const rows = await sb(
    `cohorts?name=eq.${encodeURIComponent(row.name)}&tutor_user_id=eq.${row.tutor_user_id}`,
    { method: "GET" }
  );
  if (rows.length > 0) return rows[0].id;
  const inserted = await sb(`cohorts`, {
    method: "POST",
    body: JSON.stringify(row),
  });
  return inserted[0].id;
}

async function upsertCohortMember(cohortId, userUuid) {
  // cohort_members has a "one active per user" partial unique
  // index, so just delete any existing active row for this user
  // first; reseeding shouldn't multiply memberships.
  await sb(`cohort_members?user_id=eq.${userUuid}&left_at=is.null`, { method: "DELETE" });
  await sb(`cohort_members`, {
    method: "POST",
    body: JSON.stringify({ cohort_id: cohortId, user_id: userUuid }),
  });
}

async function upsertTutorAssignment(tutorUuid, studentUuid) {
  // Single active (tutor, student) pair at a time — wipe + insert.
  await sb(
    `tutor_assignments?tutor_user_id=eq.${tutorUuid}&student_user_id=eq.${studentUuid}&ended_at=is.null`,
    { method: "DELETE" }
  );
  await sb(`tutor_assignments`, {
    method: "POST",
    body: JSON.stringify({ tutor_user_id: tutorUuid, student_user_id: studentUuid }),
  });
}

// ── Fixture set ────────────────────────────────────────────
const NOW = new Date().toISOString();
const A_WEEK_AGO = new Date(Date.now() - 7 * 24 * 60 * 60_000).toISOString();
const A_MONTH_AGO = new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString();
const IN_A_MONTH = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
// A SAT date that stays ahead of the calendar (YYYY-MM-DD). A one-time purchase opens its plan only
// until the SAT date (src/lib/plans/purchase-access.ts), so a fixed date would close it one day.
const SAT_IN_60_DAYS = new Date(Date.now() + 60 * 24 * 60 * 60_000).toISOString().slice(0, 10);

const log = (msg) => console.log(`  ${msg}`);

// ── Practice-question fixtures ─────────────────────────────
// Four clearly fake multiple-choice questions for node ma-00
// ("Linear equations (one variable)") so the practice page can
// start a quiz in CI. Ids live in the fixed uuid namespace
// 0de00000-0000-4000-8000-… and source_pdf is 'dev-fixture', so
// they are easy to find and drop:
//   delete from quiz_questions where source_pdf = 'dev-fixture';
// Never imported, never published; only seeded into a local or CI database.
const FIXTURE_NODE = "ma-00";
const FIXTURE_QUESTIONS = [
  { q: "DEV FIXTURE 1: If 2x + 3 = 11, what is x?", choices: ["2", "4", "7", "8"], correct: "B" },
  { q: "DEV FIXTURE 2: If 5x - 10 = 20, what is x?", choices: ["4", "5", "6", "30"], correct: "C" },
  { q: "DEV FIXTURE 3: If x/3 + 1 = 4, what is x?", choices: ["3", "6", "9", "12"], correct: "C" },
  { q: "DEV FIXTURE 4: If 3(x - 2) = 12, what is x?", choices: ["2", "4", "6", "8"], correct: "C" },
];

async function upsertFixtureQuestions() {
  const letters = ["A", "B", "C", "D"];
  const questions = FIXTURE_QUESTIONS.map((f, i) => ({
    id: `0de00000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    node_id: FIXTURE_NODE,
    question_text: f.q,
    raw_question_text: f.q,
    question_type: "math_computation",
    difficulty: "foundational",
    difficulty_level: 1,
    answer_format: "multiple_choice",
    correct_answer: f.correct,
    explanation_text: "Dev fixture explanation. Not a real SAT question.",
    subject: "math",
    topic_cluster: "Linear equations (one variable)",
    domain: "algebra",
    concept_slug: "linear-equations-one-variable",
    display_order: i,
    source_pdf: "dev-fixture",
    content_hash: `dev-fixture-${i + 1}`,
    publish_status: "publish_ready",
  }));
  await sb(`quiz_questions?on_conflict=id`, {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify(questions),
  });
  const choices = FIXTURE_QUESTIONS.flatMap((f, i) =>
    f.choices.map((text, j) => ({
      question_id: questions[i].id,
      letter: letters[j],
      choice_text: text,
      raw_choice_text: text,
      is_correct: letters[j] === f.correct,
    }))
  );
  await sb(`answer_choices?on_conflict=question_id,letter`, {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify(choices),
  });
}

const header = (msg) => console.log(`\n→ ${msg}`);

async function main() {
  console.log("Seeding dev fixtures into", SUPABASE_URL);

  // 0. SAT dates — must exist before any cohort insert (FK constraint).
  //    In prod these come from the sync-sat-dates cron; in CI the
  //    table is empty unless we seed it here.
  await upsertSatDatesForSeed();
  log("✓ SAT dates seeded");

  if (IS_LOCAL_DB) {
    await upsertFixtureQuestions();
    log(`✓ ${FIXTURE_QUESTIONS.length} dev-fixture practice questions seeded for ${FIXTURE_NODE}`);
    // A small Math bank the practice modes (Endless, skill sets, the Daily 10) can serve, now that
    // questions made on demand are off (scripts/dev/seed-practice-math.ts).
    execFileSync("npx", ["tsx", "scripts/dev/seed-practice-math.ts"], {
      cwd: resolve(here, ".."),
      stdio: "inherit",
      env: process.env,
    });
    // One whole full-length exam (form 99) of invented questions, so the exam opens in CI
    // (scripts/dev/seed-exam.ts).
    execFileSync("npx", ["tsx", "scripts/dev/seed-exam.ts"], {
      cwd: resolve(here, ".."),
      stdio: "inherit",
      env: process.env,
    });
  } else {
    log(`· dev-fixture practice questions skipped: ${SEED_HOST || "this database"} is not local`);
  }

  // 1. Admin ─────────────────────────────────────────────
  header("dev_seed_admin (admin)");
  await upsertUser({
    clerk_id: "dev_seed_admin",
    email: "dev-seed-admin@karman.local",
    first_name: "Dev",
    last_name: "Admin",
    role: "admin",
    onboarding_completed_at: A_MONTH_AGO,
  });
  log("✓ admin upserted");

  // 2. Fresh student — just signed up, no progress yet ───
  header("dev_seed_student_fresh (student, no progress)");
  await upsertUser({
    clerk_id: "dev_seed_student_fresh",
    email: "dev-seed-fresh@karman.local",
    first_name: "Fresh",
    last_name: "Student",
    role: "student",
    onboarding_completed_at: null,
  });
  log("✓ fresh student upserted (onboarding_completed_at=null → bounces to /onboarding)");

  // 3. Mid student — active sub, real progress + diagnostics
  header("dev_seed_student_mid (student, halfway through)");
  const midUuid = await upsertUser({
    clerk_id: "dev_seed_student_mid",
    email: "dev-seed-mid@karman.local",
    first_name: "Mid",
    last_name: "Student",
    role: "student",
    onboarding_completed_at: A_MONTH_AGO,
    sat_test_date: "2026-11-07",
    goal_sat_score: 1450,
    recent_sat_math: 600,
    recent_sat_reading: 620,
  });
  await upsertSubscription({
    user_id: "dev_seed_student_mid", // FK is clerk_id string
    stripe_subscription_id: "sub_dev_seed_mid",
    stripe_customer_id: "cus_dev_seed_mid",
    status: "active",
    plan_id: "pro",
    billing_term: "month",
    current_period_end: IN_A_MONTH,
    created_at: A_MONTH_AGO,
  });
  log("✓ subscription active (Pro, monthly)");
  await markWelcomed(midUuid, A_MONTH_AGO);
  await setLearnStatuses("dev_seed_student_mid", [
    // 4 mastered + 3 in-progress + 2 available across RW + Math.
    // best_quiz_score is smallint (0-100), not a float ratio.
    { node_id: "rw-00", status: "mastered", attempts: 3, best_quiz_score: 92 },
    { node_id: "rw-01", status: "mastered", attempts: 2, best_quiz_score: 88 },
    { node_id: "rw-02", status: "in_progress", attempts: 1, best_quiz_score: 65 },
    { node_id: "rw-03", status: "available", attempts: 0 },
    { node_id: "ma-00", status: "mastered", attempts: 2, best_quiz_score: 90 },
    { node_id: "ma-01", status: "mastered", attempts: 3, best_quiz_score: 85 },
    { node_id: "ma-02", status: "in_progress", attempts: 1, best_quiz_score: 55 },
    { node_id: "ma-03", status: "in_progress", attempts: 1, best_quiz_score: 60 },
    { node_id: "ma-04", status: "available", attempts: 0 },
  ]);
  log("✓ 4 mastered + 3 in-progress nodes");
  await upsertDiagnostic(midUuid, A_MONTH_AGO, 1050, 1150, {
    algebra: 55,
    advanced_math: 40,
    geometry: 50,
    data_analysis: 45,
    info_ideas: 60,
    craft_structure: 55,
    expression_ideas: 50,
    conventions: 65,
  });
  await upsertDiagnostic(midUuid, A_WEEK_AGO, 1200, 1300, {
    algebra: 72,
    advanced_math: 60,
    geometry: 68,
    data_analysis: 65,
    info_ideas: 75,
    craft_structure: 72,
    expression_ideas: 68,
    conventions: 82,
  });
  log("✓ 2 diagnostics (showing 150-pt improvement over the month)");

  // 4. Stuck student — placement failed, no cohort or tutor
  header("dev_seed_student_stuck (placement_failure_at set)");
  const stuckUuid = await upsertUser({
    clerk_id: "dev_seed_student_stuck",
    email: "dev-seed-stuck@karman.local",
    first_name: "Stuck",
    last_name: "Student",
    role: "student",
    onboarding_completed_at: A_WEEK_AGO,
    placement_failure_at: A_WEEK_AGO,
    // moves with the calendar: their Cohort purchase lasts until this date
    sat_test_date: SAT_IN_60_DAYS,
  });
  // Placement only fails for the cohort and private plans, so the stuck student bought the cohort
  // (a one-time purchase lives in plan_grants). Their portal opens on Homework, which says they are
  // being matched with a tutor. An older seed gave them a Practice subscription: drop it.
  await sb(`subscriptions?stripe_subscription_id=eq.sub_dev_seed_stuck`, { method: "DELETE" });
  await sb(`plan_grants?on_conflict=id`, {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify({
      id: "0de00000-0000-4000-8000-0000000057c0",
      user_id: "dev_seed_student_stuck",
      plan_id: "cohort",
      source: "purchase",
      source_ref: "cs_dev_seed_stuck",
      starts_at: A_WEEK_AGO,
      created_at: A_WEEK_AGO,
    }),
  });
  await markWelcomed(stuckUuid, A_WEEK_AGO);
  log("✓ cohort bought, no cohort yet: Homework says they are being matched with a tutor");

  // 5. Tutor — active with payouts enabled + a real cohort + a
  //    1:1 student so the /tutor portal isn't a double empty state.
  header("dev_seed_tutor (tutor with cohort + 1:1 assignment)");
  const tutorUuid = await upsertUser({
    clerk_id: "dev_seed_tutor",
    email: "dev-seed-tutor@karman.local",
    first_name: "Dev",
    last_name: "Tutor",
    role: "tutor",
    onboarding_completed_at: A_MONTH_AGO,
    stripe_connect_account_id: "acct_dev_seed_tutor",
    stripe_connect_onboarded_at: A_MONTH_AGO,
    stripe_payouts_enabled: true,
    hourly_rate: 65,
    time_zone: "America/New_York",
  });
  log("✓ tutor upserted");

  // Cohort owned by the tutor on a known SAT date. The 2026-11-07
  // row is from STATIC_SAT_DATES (seeded by sync-sat-dates cron).
  const cohortId = await upsertCohort({
    name: "Dev Seed Small Group",
    tier: "small_group",
    sat_date: "2026-11-07",
    tutor_user_id: tutorUuid,
    max_size: 5,
    status: "active",
  });
  await upsertCohortMember(cohortId, midUuid);
  log("✓ cohort created + mid student added");

  // 1:1 assignment so /tutor shows a Student row.
  await upsertTutorAssignment(tutorUuid, midUuid);
  log("✓ tutor_assignments row → mid student");

  // 6. Parent linked to mid student
  header("dev_seed_parent (parent linked to mid student)");
  const parentUuid = await upsertUser({
    clerk_id: "dev_seed_parent",
    email: "dev-seed-parent@karman.local",
    first_name: "Dev",
    last_name: "Parent",
    role: "parent",
    onboarding_completed_at: A_MONTH_AGO,
  });
  await upsertParentStudentLink(parentUuid, midUuid);
  log("✓ parent_student_links row → student_mid");

  // ── Summary ──────────────────────────────────────────────
  console.log("\n✓ Seed complete. Switch personas via .env.local:\n");
  for (const id of [
    "dev_seed_admin",
    "dev_seed_student_fresh",
    "dev_seed_student_mid",
    "dev_seed_student_stuck",
    "dev_seed_tutor",
    "dev_seed_parent",
  ]) {
    console.log(`  DEV_IMPERSONATE_CLERK_ID=${id}`);
  }
  console.log("\n  then restart `npm run dev:next`.\n");
}

main().catch((err) => {
  console.error("\n✗ seed failed:", err.message);
  process.exit(1);
});
