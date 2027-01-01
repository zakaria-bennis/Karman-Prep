import "server-only";
/*
 * A student invites a parent (founder, 2026-11-07: "Invite a parent" in the student's Settings;
 * 2026-11-08: parents have their own account). The other direction, a parent inviting their
 * student, is student-invites.ts. Turning a new account into a parent account is account.ts.
 *
 * How it works (hardened 2026-11-28: "a great system in place that can't be hijacked maliciously
 * for the parent link")
 *   1. The student makes an invite in Settings: a link (/join/parent/<token>) and an 8-letter code,
 *      sent from their own email. The database keeps only SHA-256 hashes of both, with an expiry
 *      (14 days). A new invite cancels the student's older ones that nobody has opened yet.
 *   2. An adult opens the link, or types the code in the parent portal, signed in. That only
 *      claims the invite for that adult: nothing is linked, and the adult sees nothing of the
 *      student.
 *   3. The student sees, in Settings, the adult's name and email, and says yes or no. Yes links
 *      the two in one transaction (confirm_parent_invite in
 *      supabase/migrations/20261128130000_parent_invites_hashed_confirmed.sql); no closes the
 *      invite. Either side can disconnect later.
 *   4. A parent on a paid Cohort seat (src/lib/reserve) is not linked by the payment (review S7,
 *      2026-12-01). askToConnect puts them at step 3 directly: the same row, already claimed by
 *      that parent, with a link and code nobody holds. The student answers it like any other.
 *
 * Threat model. The parent portal shows a child's results, so nobody becomes a child's parent
 * without the child agreeing to that named adult, in their own account.
 *
 *   Guessing links                 Links are 256 random bits (INVITE_TOKEN_PATTERN). Those sent
 *                                  before 2026-11-28 are 192 bits and expire within 14 days.
 *   Guessing codes                 Codes are 40 bits. Wrong codes are counted: 10 per account in
 *                                  any 24 hours, then that account can't type codes until the
 *                                  day has passed; and 300 across the whole site in any hour,
 *                                  then nobody can until the hour has passed (links still work).
 *                                  A code that is guessed only claims the invite: the student
 *                                  still sees the guesser's name and email and must say yes.
 *   A leaked or forwarded link     Same: the stranger only claims it, and the student sees who.
 *     or code                      The first claim holds; a second adult is told someone else
 *                                  opened it, without being told who. The student says no, which
 *                                  closes it, and can make a new invite.
 *   Reuse after use                One use: yes, no and cancel each close the invite. The SQL
 *                                  function locks the row, so two confirms cannot both link.
 *   A link that never expires      14 days, checked again in the transaction.
 *   Invites made in a student's    Made only by a server action that reads the signed-in session
 *     name                         and requires a student account. Confirming does the same: the
 *                                  invite must belong to the signed-in student.
 *   A student silently             Confirming only adds a parent; a student has at most 4 and
 *     re-parented                  sees each in Settings, with Disconnect.
 *   Flooding                       5 invites per student in any 24 hours; only the newest link
 *                                  and code work.
 *   A parent who paid for a seat   Paying links nobody. The parent waits like any other adult, sees
 *                                  nothing of the student, and is asked for once: after a no, or a
 *                                  disconnect, the seat never asks for that adult again.
 *   A leaked database or log       Only hashes are stored, and a CHECK refuses raw values. A code's
 *                                  hash could be reversed by trying every code (40 bits); doing so
 *                                  only gets a claim, which the student still has to approve.
 *   Open redirects                 Pages build their own sign-in return address from the checked
 *                                  token; nothing is read from a redirect_url.
 *
 * Not covered: someone who controls the student's own signed-in account can approve an adult for
 * them; that is the account's own security (Clerk), not the invite's.
 */
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { DAY_MS, hashInviteToken, newInviteToken } from "./invite-core";
import { closeRequestsFor } from "./student-invites";
import {
  decideClaim,
  decideCodeAttempt,
  decideStudentCreate,
  LINK_CODE_PATTERN,
  newLinkCode,
  normalizeLinkCode,
  PARENT_INVITE_LIMITS,
  PARENT_LINK_TOKEN_PATTERN,
  type ClaimOutcome,
  type ConfirmOutcome,
  type ParentInviteRow,
} from "./parent-invite-model";

type Db = UntypedAdmin;

const COLUMNS =
  "id, student_user_id, created_at, expires_at, claimed_by_user_id, claimed_at, accepted_at, declined_at, revoked_at";

type RawRow = {
  id: string;
  student_user_id: string;
  created_at: string;
  expires_at: string;
  claimed_by_user_id: string | null;
  claimed_at?: string | null;
  accepted_at: string | null;
  declined_at: string | null;
  revoked_at: string | null;
};

const toRow = (r: RawRow): ParentInviteRow => ({
  id: r.id,
  studentUserId: r.student_user_id,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  claimedByUserId: r.claimed_by_user_id,
  acceptedAt: r.accepted_at,
  declinedAt: r.declined_at,
  revokedAt: r.revoked_at,
});

type Person = { first_name: string | null; last_name: string | null; email: string | null };
const nameOf = (u: Person) =>
  [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email || "";

// ---------------------------------------------------------------- the student makes an invite

export type CreateResult =
  | { ok: true; token: string; code: string; expiresAt: string }
  | { ok: false; reason: "limit" };

export async function createInvite(
  studentUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<CreateResult> {
  const { data: recent, error } = await db
    .from("parent_invites")
    .select("created_at")
    .eq("student_user_id", studentUserId)
    .gt("created_at", new Date(now.getTime() - DAY_MS).toISOString());
  if (error) throw error;
  const decision = decideStudentCreate(
    ((recent ?? []) as { created_at: string }[]).map((r) => r.created_at),
    now
  );
  if (!decision.ok) return decision;
  // only the newest link and code work: the older ones nobody opened are cancelled. An adult who
  // already waits for an answer keeps waiting until the student says yes or no.
  const { error: revokeError } = await db
    .from("parent_invites")
    .update({ revoked_at: now.toISOString() })
    .eq("student_user_id", studentUserId)
    .is("claimed_by_user_id", null)
    .is("accepted_at", null)
    .is("declined_at", null)
    .is("revoked_at", null);
  if (revokeError) throw revokeError;
  const token = newInviteToken();
  const tokenHash = await hashInviteToken(token);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = newLinkCode();
    const { error: insertError } = await db.from("parent_invites").insert({
      student_user_id: studentUserId,
      token_hash: tokenHash,
      code_hash: await hashInviteToken(code),
      created_at: now.toISOString(),
      expires_at: decision.expiresAt,
    });
    if (!insertError) return { ok: true, token, code, expiresAt: decision.expiresAt };
    if (insertError.code !== "23505") throw insertError;
  }
  throw new Error("Could not make a free link code.");
}

// ---------------------------------------------------------------- what the student sees

export interface StudentClaim {
  inviteId: string;
  /** The adult who waits for the student's yes or no. */
  name: string;
  email: string | null;
}

/** Every adult waiting for this student's answer, longest wait first. */
export async function claimsToAnswer(
  studentUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<StudentClaim[]> {
  const { data, error } = await db
    .from("parent_invites")
    .select(
      `${COLUMNS}, adult:users!parent_invites_claimed_by_user_id_fkey (first_name, last_name, email)`
    )
    .eq("student_user_id", studentUserId)
    .is("accepted_at", null)
    .is("declined_at", null)
    .is("revoked_at", null)
    .gt("expires_at", now.toISOString())
    .order("created_at", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as (RawRow & { adult: Person | Person[] | null })[]).flatMap((r) => {
    const adult = Array.isArray(r.adult) ? r.adult[0] : r.adult;
    if (!r.claimed_by_user_id || !adult) return [];
    return [{ inviteId: r.id, name: nameOf(adult) || "Someone", email: adult.email ?? null }];
  });
}

// ---------------------------------------------------------------- a seat's parent asks

export type AskOutcome =
  /** The parent now waits for the student's yes. */
  | "asked"
  /** They were already waiting. */
  | "waiting"
  | "linked"
  /** The student said no to this adult before, or disconnected them: not asked again. */
  | "answered"
  | "role";

/** A parent on a paid seat asks its student to connect (src/lib/reserve). Links nothing: it makes
 *  an invite already claimed by that parent, which the student answers in Settings. Nobody holds
 *  its link or code, so it can only be answered, never opened. */
export async function askToConnect(
  studentUserId: string,
  parentUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<AskOutcome> {
  if (studentUserId === parentUserId) return "role";
  const [people, link, before] = await Promise.all([
    db.from("users").select("id, role").in("id", [studentUserId, parentUserId]),
    db
      .from("parent_student_links")
      .select("parent_user_id")
      .eq("student_user_id", studentUserId)
      .eq("parent_user_id", parentUserId),
    db
      .from("parent_invites")
      .select(COLUMNS)
      .eq("student_user_id", studentUserId)
      .eq("claimed_by_user_id", parentUserId),
  ]);
  for (const r of [people, link, before]) if (r.error) throw r.error;
  const roleOf = (id: string) =>
    ((people.data ?? []) as { id: string; role: string | null }[]).find((u) => u.id === id)?.role;
  if (roleOf(studentUserId) !== "student" || roleOf(parentUserId) !== "parent") return "role";
  if (link.data?.length) return "linked";
  const rows = ((before.data ?? []) as RawRow[]).map(toRow);
  if (rows.some((r) => r.acceptedAt || r.declinedAt)) return "answered";
  if (rows.some((r) => !r.revokedAt && new Date(r.expiresAt).getTime() > now.getTime()))
    return "waiting";
  const { error } = await db.from("parent_invites").insert({
    student_user_id: studentUserId,
    token_hash: await hashInviteToken(newInviteToken()),
    code_hash: await hashInviteToken(newInviteToken()),
    created_at: now.toISOString(),
    expires_at: new Date(now.getTime() + PARENT_INVITE_LIMITS.ttlDays * DAY_MS).toISOString(),
    claimed_by_user_id: parentUserId,
    claimed_at: now.toISOString(),
  });
  if (error) throw error;
  return "asked";
}

// ---------------------------------------------------------------- an adult opens it

export type InviteKey = { token: string } | { code: string };

async function findByKey(key: InviteKey, db: Db): Promise<ParentInviteRow | null> {
  const byToken = "token" in key;
  const value = byToken ? key.token : normalizeLinkCode(key.code);
  if (!(byToken ? PARENT_LINK_TOKEN_PATTERN : LINK_CODE_PATTERN).test(value)) return null;
  const { data, error } = await db
    .from("parent_invites")
    .select(COLUMNS)
    .eq(byToken ? "token_hash" : "code_hash", await hashInviteToken(value))
    .maybeSingle();
  if (error) throw error;
  return data ? toRow(data as RawRow) : null;
}

async function studentFirstName(studentUserId: string, db: Db): Promise<string> {
  const { data } = await db
    .from("users")
    .select("first_name")
    .eq("id", studentUserId)
    .maybeSingle();
  return (data?.first_name as string | null) || "your student";
}

export interface ClaimView {
  outcome: ClaimOutcome;
  /** Only when this adult may know it: the invite is theirs to claim or already theirs. */
  studentFirstName: string | null;
  /** It connected someone: a closed invite may instead have been declined or replaced. */
  used?: boolean;
  /** It connects nobody any more: used, answered, taken back or run out. */
  over?: boolean;
}

/** What the join page shows this adult, without changing anything. */
export async function viewInvite(
  key: InviteKey,
  adultUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<ClaimView> {
  const invite = await findByKey(key, db);
  const outcome = decideClaim(invite, adultUserId, now);
  const named = outcome === "claimed" || outcome === "yours";
  return {
    outcome,
    used: !!invite?.acceptedAt,
    // judged as anyone else's, since the student's own link always answers "self"
    over: !["claimed", "taken"].includes(decideClaim(invite, "", now)),
    studentFirstName: named && invite ? await studentFirstName(invite.studentUserId, db) : null,
  };
}

/** The adult claims the invite. Only the first adult can; nothing is linked until the student
 *  says yes. */
export async function claimInvite(
  key: InviteKey,
  adultUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<ClaimView> {
  const invite = await findByKey(key, db);
  const first = decideClaim(invite, adultUserId, now);
  if (first !== "claimed" || !invite)
    return {
      outcome: first,
      studentFirstName:
        first === "yours" && invite ? await studentFirstName(invite.studentUserId, db) : null,
    };
  const { data, error } = await db
    .from("parent_invites")
    .update({ claimed_by_user_id: adultUserId, claimed_at: now.toISOString() })
    .eq("id", invite.id)
    .is("claimed_by_user_id", null)
    .is("accepted_at", null)
    .is("declined_at", null)
    .is("revoked_at", null)
    .gt("expires_at", now.toISOString())
    .select("id");
  if (error) throw error;
  // someone else's claim landed between the read and this write
  if (!data?.length) return { outcome: "taken", studentFirstName: null };
  return { outcome: "claimed", studentFirstName: await studentFirstName(invite.studentUserId, db) };
}

/** Invites this adult has claimed and the student hasn't answered yet, for the parent portal. */
export async function claimsWaiting(
  adultUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<{ id: string; studentFirstName: string; sentAt: string }[]> {
  const { data, error } = await db
    .from("parent_invites")
    .select(`${COLUMNS}, student:users!parent_invites_student_user_id_fkey (first_name)`)
    .eq("claimed_by_user_id", adultUserId)
    .is("accepted_at", null)
    .is("declined_at", null)
    .is("revoked_at", null)
    .gt("expires_at", now.toISOString());
  if (error) throw error;
  type S = { first_name: string | null };
  return ((data ?? []) as (RawRow & { student: S | S[] | null })[]).map((r) => {
    const s = Array.isArray(r.student) ? r.student[0] : r.student;
    return {
      id: r.id,
      studentFirstName: s?.first_name || "Your student",
      sentAt: r.claimed_at ?? r.created_at,
    };
  });
}

/** How long a no is shown to the adult who asked. */
const REFUSED_DAYS = 14;

/** Students who said no to this adult lately, for the parent portal: without it the request just disappears. */
export async function claimsRefused(
  adultUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<{ id: string; studentUserId: string; studentFirstName: string }[]> {
  const { data, error } = await db
    .from("parent_invites")
    .select(`${COLUMNS}, student:users!parent_invites_student_user_id_fkey (first_name)`)
    .eq("claimed_by_user_id", adultUserId)
    .gt("declined_at", new Date(now.getTime() - REFUSED_DAYS * DAY_MS).toISOString());
  if (error) throw error;
  type S = { first_name: string | null };
  return ((data ?? []) as (RawRow & { student: S | S[] | null })[])
    .filter((r) => r.declined_at)
    .map((r) => {
      const s = Array.isArray(r.student) ? r.student[0] : r.student;
      return {
        id: r.id,
        studentUserId: r.student_user_id,
        studentFirstName: s?.first_name || "Your student",
      };
    });
}

/** The adult takes back a request the student has not answered. False when there was none to take back. */
export async function cancelClaim(
  adultUserId: string,
  inviteId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<boolean> {
  const { data, error } = await db
    .from("parent_invites")
    .update({ revoked_at: now.toISOString() })
    .eq("id", inviteId)
    .eq("claimed_by_user_id", adultUserId)
    .is("accepted_at", null)
    .is("declined_at", null)
    .is("revoked_at", null)
    .select("id");
  if (error) throw error;
  return Boolean(data?.length);
}

// ---------------------------------------------------------------- typed codes are limited

export async function codeAttemptGate(
  adultUserId: string,
  db: Db = untypedAdmin(),
  now = new Date(),
  /** Tries already written for the request asking (claimWithCode writes its own first). */
  own = 0
): Promise<"ok" | "account" | "sitewide"> {
  const [mine, all] = await Promise.all([
    db
      .from("parent_code_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", adultUserId)
      .gt("created_at", new Date(now.getTime() - DAY_MS).toISOString()),
    db
      .from("parent_code_attempts")
      .select("id", { count: "exact", head: true })
      .gt("created_at", new Date(now.getTime() - 60 * 60 * 1000).toISOString()),
  ]);
  if (mine.error) throw mine.error;
  if (all.error) throw all.error;
  return decideCodeAttempt((mine.count ?? 0) - own, (all.count ?? 0) - own);
}

/** Types a code, within the limits. A code that doesn't claim anything counts as a wrong try.
 *  The try is written down BEFORE the limits are read (review P8): tries sent all at once then see
 *  each other, so no burst gets past the account's limit. A try the limits refuse, or a right code,
 *  is taken back off the count, so only wrong codes that were really tried count, and one account's
 *  refused burst cannot fill the site-wide count. */
export async function claimWithCode(
  code: string,
  adultUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<ClaimView | { outcome: "limit" | "busy"; studentFirstName: null }> {
  const attemptId = crypto.randomUUID();
  const { error } = await db
    .from("parent_code_attempts")
    .insert({ id: attemptId, user_id: adultUserId, created_at: now.toISOString() });
  if (error) throw error;
  const takeBack = async () => {
    const { error: undo } = await db.from("parent_code_attempts").delete().eq("id", attemptId);
    if (undo) throw undo;
  };
  // the counts include this try, so the gate is asked about the tries before it
  const gate = await codeAttemptGate(adultUserId, db, now, 1);
  if (gate !== "ok") {
    await takeBack();
    return { outcome: gate === "account" ? "limit" : "busy", studentFirstName: null };
  }
  const result = await claimInvite({ code }, adultUserId, db, now);
  if (result.outcome === "claimed" || result.outcome === "yours") await takeBack();
  return result;
}

// ---------------------------------------------------------------- the student answers

/** The student says yes to the adult who claimed their invite. Checked and written in one
 *  transaction by confirm_parent_invite. */
export async function confirmInvite(
  inviteId: string,
  studentUserId: string,
  db: Db = untypedAdmin()
): Promise<ConfirmOutcome> {
  const { data, error } = await db.rpc("confirm_parent_invite", {
    p_invite_id: inviteId,
    p_student_user_id: studentUserId,
    p_max_parents: PARENT_INVITE_LIMITS.maxParents,
  });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as { outcome: ConfirmOutcome } | undefined;
  if (!row) throw new Error("confirm_parent_invite returned nothing");
  if (row.outcome === "linked") {
    const { data: done } = await db
      .from("parent_invites")
      .select("claimed_by_user_id")
      .eq("id", inviteId)
      .maybeSingle();
    if (done?.claimed_by_user_id)
      await closeRequestsFor(
        { parentUserId: done.claimed_by_user_id as string, studentUserId },
        db
      );
  }
  return row.outcome;
}

/** The student says no: the invite closes and the adult is never linked. */
export async function declineInvite(
  inviteId: string,
  studentUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<boolean> {
  const { data, error } = await db
    .from("parent_invites")
    .update({ declined_at: now.toISOString() })
    .eq("id", inviteId)
    .eq("student_user_id", studentUserId)
    .is("accepted_at", null)
    .is("declined_at", null)
    .is("revoked_at", null)
    .select("id");
  if (error) throw error;
  return Boolean(data?.length);
}
