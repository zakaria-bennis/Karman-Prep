import "server-only";
/*
 * A parent invites their student (founder, 2026-11-28: "they should be able to send something for
 * the student to first create their account and then take the exam", and "a great system ... that
 * can't be hijacked maliciously for the parent link"). The other direction, a student inviting a
 * parent, is invites.ts.
 *
 * How it works
 *   1. A signed-in parent account makes a link: /join/student/<token>. The token is 32 random bytes.
 *      The database keeps only its SHA-256, the parent's id and an expiry (7 days).
 *   2. The student opens it. Signed out, they make their account first, and sign-up brings them
 *      back to the same link.
 *   3. Signed in as a student, they see who invited them and choose: connect, or don't.
 *      Connecting spends the invite and writes parent_student_links in one transaction
 *      (accept_student_invite in supabase/migrations/20261128120000_student_invites.sql).
 *   4. Either way they go on to the free test at a fixed address (STUDENT_INVITE_NEXT).
 *   5. The parent sees each request under the first name they typed for it, as waiting or declined,
 *      and can cancel a waiting one. The name is the parent's own label: it proves nothing. Its
 *      first name is on the page while the link is open, for a family that mixes two links up, and
 *      nowhere else (not in the address, the title or a preview). Once a student accepts, the parent's other open
 *      requests for that student close; a brother's or sister's stays. Either side can disconnect
 *      later.
 *
 * Threat model: the parent portal shows a child's results, so the rule above all is that nobody
 * becomes a child's parent, and no child's data becomes visible, without both sides agreeing. The
 * parent agrees by making the link while signed in; the student agrees by pressing Connect while
 * signed in to their own account.
 *
 *   Guessing or listing links        A token is 256 random bits; there is nothing to count through
 *                                    and no short code for this direction. Malformed tokens are
 *                                    turned away before the database is asked.
 *   A leaked or forwarded link       Opening it links nothing. The person must be signed in as a
 *     (a stranger attaching to a     student and press Connect, after reading the parent's name
 *     parent, or a child attached    and email; the copy tells them to connect only if they know
 *     to the wrong adult)            the person. A stranger who does press Connect gives the parent
 *                                    sight of the stranger's own account, never anyone else's, and
 *                                    the parent sees who connected and can disconnect.
 *   Reuse after use                  One use: accepting or cancelling closes the invite, and so does
 *                                    a no from the student it names.
 *                                    The SQL function locks the row, so two tabs racing on one link
 *                                    cannot both connect.
 *   A link that never expires        7 days, checked in the transaction, not only on the page.
 *   Invites made in a parent's name  Made only by a server action that reads the signed-in Clerk
 *     by someone else                session and requires a parent account. The parent id never
 *                                    comes from the browser. Admin accounts cannot make them.
 *   A student silently re-parented   Accepting only adds a link, never removes or replaces one,
 *                                    and only by the student's own press. A student can have at
 *                                    most 4 parents, sees every one in Account and can disconnect.
 *   Open redirects                   The page builds its own sign-up return address from the
 *                                    checked token, and after the choice always goes to
 *                                    STUDENT_INVITE_NEXT. Nothing is taken from a redirect_url.
 *   Flooding                         10 links per parent in any 24 hours; at most 3 waiting at
 *                                    once (a new one cancels the oldest).
 *   A leaked database or log         Only hashes are stored; a hash cannot be turned into a link.
 *   The link in the Referer header   The join page sends no referrer.
 *   Wrong account on a shared        A parent opening their own link is told so and offered a
 *     family computer                switch; a parent, tutor or admin account can never accept.
 *
 * Not covered: someone who controls the student's own signed-in account can press Connect for
 * them; that is the account's own security (Clerk), not the link's.
 */
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { DAY_MS, hashInviteToken, newInviteToken, INVITE_TOKEN_PATTERN } from "./invite-core";
import {
  decideAccept,
  decideCreate,
  inviteStatus,
  LABEL_MAX,
  invitedName,
  sameLabel,
  STUDENT_INVITE_LIMITS,
  type AcceptOutcome,
  type InviteRow,
  type InviteStatus,
} from "./student-invite-model";

type Db = UntypedAdmin;

const COLUMNS =
  "id, parent_user_id, created_at, expires_at, accepted_at, accepted_by_user_id, declined_at, revoked_at, student_label";

type RawRow = {
  id: string;
  parent_user_id: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  accepted_by_user_id: string | null;
  declined_at: string | null;
  revoked_at: string | null;
  student_label?: string | null;
};

const toRow = (r: RawRow): InviteRow => ({
  id: r.id,
  parentUserId: r.parent_user_id,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  acceptedAt: r.accepted_at,
  acceptedByUserId: r.accepted_by_user_id,
  declinedAt: r.declined_at,
  revokedAt: r.revoked_at,
  label: r.student_label ?? null,
});

const nameOf = (u: { first_name: string | null; last_name: string | null }) =>
  [u.first_name, u.last_name].filter(Boolean).join(" ");

// ---------------------------------------------------------------- the parent makes a link

export type CreateResult = { ok: true; token: string } | { ok: false; reason: "limit" | "role" };

export async function createStudentInvite(
  parentUserId: string,
  /** The student's first name, as the parent calls them. */
  label: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<CreateResult> {
  const { data: me, error: meError } = await db
    .from("users")
    .select("role")
    .eq("id", parentUserId)
    .maybeSingle();
  if (meError) throw meError;
  if (me?.role !== "parent") return { ok: false, reason: "role" };
  const dayAgo = new Date(now.getTime() - DAY_MS).toISOString();
  const { data: recent, error } = await db
    .from("student_invites")
    .select(COLUMNS)
    .eq("parent_user_id", parentUserId)
    .or(
      `created_at.gt."${dayAgo}",and(accepted_at.is.null,declined_at.is.null,revoked_at.is.null,expires_at.gt."${now.toISOString()}")`
    );
  if (error) throw error;
  const decision = decideCreate(((recent ?? []) as RawRow[]).map(toRow), now);
  if (!decision.ok) return decision;
  if (decision.cancel.length) {
    const { error: cancelError } = await db
      .from("student_invites")
      .update({ revoked_at: now.toISOString(), student_label: null })
      .in("id", decision.cancel)
      .eq("parent_user_id", parentUserId)
      .is("accepted_at", null)
      .is("declined_at", null);
    if (cancelError) throw cancelError;
  }
  const token = newInviteToken();
  const { error: insertError } = await db.from("student_invites").insert({
    parent_user_id: parentUserId,
    token_hash: await hashInviteToken(token),
    created_at: now.toISOString(),
    expires_at: decision.expiresAt,
    student_label: label.trim().slice(0, LABEL_MAX) || null,
  });
  if (insertError) throw insertError;
  return { ok: true, token };
}

// ---------------------------------------------------------------- the parent's list

export interface InviteListItem {
  id: string;
  status: InviteStatus;
  createdAt: string;
  expiresAt: string;
  /** The student who connected; only for a connected invite. */
  studentName: string | null;
  /** Who the parent said it is for. */
  label: string | null;
  declinedAt: string | null;
}

export async function listStudentInvites(
  parentUserId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<InviteListItem[]> {
  const { data, error } = await db
    .from("student_invites")
    .select(
      `${COLUMNS}, student:users!student_invites_accepted_by_user_id_fkey (first_name, last_name, email)`
    )
    .eq("parent_user_id", parentUserId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  type S = { first_name: string | null; last_name: string | null; email: string | null };
  return ((data ?? []) as (RawRow & { student: S | S[] | null })[]).map((r) => {
    const s = Array.isArray(r.student) ? r.student[0] : r.student;
    const row = toRow(r);
    const status = inviteStatus(row, now);
    return {
      id: row.id,
      status,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      studentName: status === "connected" && s ? nameOf(s) || s.email || "Your student" : null,
      label: row.label,
      declinedAt: row.declinedAt,
    };
  });
}

/** Cancels one of this parent's waiting links. False when there was none to cancel. */
export async function cancelStudentInvite(
  parentUserId: string,
  inviteId: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<boolean> {
  const { data, error } = await db
    .from("student_invites")
    .update({ revoked_at: now.toISOString(), student_label: null })
    .eq("id", inviteId)
    .eq("parent_user_id", parentUserId)
    .is("accepted_at", null)
    .is("declined_at", null)
    .is("revoked_at", null)
    .select("id");
  if (error) throw error;
  return Boolean(data?.length);
}

// ---------------------------------------------------------------- the student opens it

export type InviteView =
  | {
      state: "open";
      parent: { id: string; firstName: string; name: string; email: string | null };
      /** The first name the parent typed for who it is for. */
      forName: string | null;
    }
  // `parentId`: whose it was, to tell a student who is connected to them already from one who is not
  | { state: "used" | "expired" | "missing"; parentId?: string };

async function findByToken(token: string, db: Db): Promise<InviteRow | null> {
  if (!INVITE_TOKEN_PATTERN.test(token)) return null;
  const { data, error } = await db
    .from("student_invites")
    .select(COLUMNS)
    .eq("token_hash", await hashInviteToken(token))
    .maybeSingle();
  if (error) throw error;
  return data ? toRow(data as RawRow) : null;
}

/** What the join page shows. The parent's name is read only for an open invite. */
export async function viewStudentInvite(
  token: string,
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<InviteView> {
  const invite = await findByToken(token, db);
  if (!invite) return { state: "missing" };
  const status = inviteStatus(invite, now);
  if (status === "expired" || status === "cancelled")
    return { state: "expired", parentId: invite.parentUserId };
  if (status !== "waiting") return { state: "used", parentId: invite.parentUserId };
  const { data: p, error } = await db
    .from("users")
    .select("id, first_name, last_name, email, role")
    .eq("id", invite.parentUserId)
    .maybeSingle();
  if (error) throw error;
  if (!p || p.role !== "parent") return { state: "missing" };
  const name = nameOf(p) || (p.email as string | null) || "Your parent";
  return {
    state: "open",
    parent: {
      id: p.id as string,
      firstName: (p.first_name as string | null) || name.split(" ")[0],
      name,
      email: (p.email as string | null) ?? null,
    },
    forName: invitedName(invite.label),
  };
}

/** Says yes: checks first (for a clear message), then the SQL function checks again and writes. */
export async function acceptStudentInvite(
  token: string,
  student: { id: string; role: string | null },
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<{ outcome: AcceptOutcome; parentUserId?: string }> {
  const invite = await findByToken(token, db);
  let parentRole: string | null = null;
  let otherParents = 0;
  if (invite) {
    const [{ data: p }, { count }] = await Promise.all([
      db.from("users").select("role").eq("id", invite.parentUserId).maybeSingle(),
      db
        .from("parent_student_links")
        .select("parent_user_id", { count: "exact", head: true })
        .eq("student_user_id", student.id)
        .neq("parent_user_id", invite.parentUserId),
    ]);
    parentRole = (p?.role as string | null) ?? null;
    otherParents = count ?? 0;
  }
  // connected already, by this link pressed twice or by another: that stands. An open one was for a brother or sister
  // and waits for them: taken here it gave this child the other one's name
  const connected = async () => {
    if (!invite || student.role !== "student") return false;
    const { data: had, error: unread } = await db
      .from("parent_student_links")
      .select("parent_user_id")
      .eq("parent_user_id", invite.parentUserId)
      .eq("student_user_id", student.id)
      .maybeSingle();
    if (unread) throw unread;
    return Boolean(had);
  };
  if (await connected()) return { outcome: "linked", parentUserId: invite!.parentUserId };
  const first = decideAccept({ invite, student, parentRole, otherParents }, now);
  if (first !== "linked") return { outcome: first };
  const { data, error } = await db.rpc("accept_student_invite", {
    p_token_hash: await hashInviteToken(token),
    p_student_user_id: student.id,
    p_max_parents: STUDENT_INVITE_LIMITS.maxParents,
  });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as
    | { outcome: AcceptOutcome; linked_parent_id: string | null }
    | undefined;
  if (!row) throw new Error("accept_student_invite returned nothing");
  // two presses at the same moment: the other one connected them
  if (row.outcome === "closed" && (await connected()))
    return { outcome: "linked", parentUserId: invite!.parentUserId };
  if (row.outcome === "linked" && invite) {
    await closeRequestsFor(
      { parentUserId: invite.parentUserId, studentUserId: student.id },
      db,
      now,
      invite
    );
  }
  return { outcome: row.outcome, parentUserId: row.linked_parent_id ?? undefined };
}

/** The two are connected: every other request this parent has open for the same student closes, by the name the
 *  parent gave it or by the student's own, and one they said no to before loses its name, so Account stops showing
 *  it; one for a brother or sister stays. Never throws: they are connected
 *  already. */
export async function closeRequestsFor(
  { parentUserId, studentUserId }: { parentUserId: string; studentUserId: string },
  db: Db = untypedAdmin(),
  now = new Date(),
  /** The parent's link that was accepted, when it was one. */
  accepted: Pick<InviteRow, "id" | "label"> | null = null
): Promise<void> {
  try {
    const at = now.toISOString();
    const [open, student] = await Promise.all([
      db
        .from("student_invites")
        .select("id, student_label")
        .eq("parent_user_id", parentUserId)
        .is("accepted_at", null)
        .is("revoked_at", null),
      db.from("users").select("first_name").eq("id", studentUserId).maybeSingle(),
    ]);
    if (open.error ?? student.error) throw open.error ?? student.error;
    const names = [accepted?.label, student.data?.first_name as string | null | undefined];
    const same = ((open.data ?? []) as { id: string; student_label: string | null }[])
      .filter((r) => names.some((n) => sameLabel(n, r.student_label)))
      .map((r) => r.id);
    const done = await Promise.all([
      same.length
        ? db
            .from("student_invites")
            .update({ revoked_at: at, student_label: null })
            .in("id", same)
            .is("accepted_at", null)
            .is("declined_at", null)
        : null,
      same.length
        ? db.from("student_invites").update({ student_label: null }).in("id", same)
        : null,
      // the label did its work: nothing about the student stays on the parent's old request. One who gave no name
      // of their own yet keeps it: it is all that tells two children apart in the parent's email (runs/parent.ts)
      accepted && (student.data?.first_name as string | null | undefined)?.trim()
        ? db.from("student_invites").update({ student_label: null }).eq("id", accepted.id)
        : null,
      // a request of this parent's that waited for this student's answer in Settings
      db
        .from("parent_invites")
        .update({ revoked_at: at })
        .eq("student_user_id", studentUserId)
        .eq("claimed_by_user_id", parentUserId)
        .is("accepted_at", null)
        .is("declined_at", null)
        .is("revoked_at", null),
    ]);
    for (const d of done) if (d?.error) throw d.error;
  } catch (error) {
    console.error("[parent] the other requests were not closed", error);
  }
}

/** Says no. By the one the link was made for, it closes the invite so it can't be used again. Only a student account
 *  can. */
export async function declineStudentInvite(
  token: string,
  student: { id: string; role: string | null },
  db: Db = untypedAdmin(),
  now = new Date()
): Promise<boolean> {
  if (student.role !== "student") return false;
  const invite = await findByToken(token, db);
  if (!invite || invite.parentUserId === student.id) return false;
  // a link made for Lea, and it is not known to be Lea who says no: nobody is told that Lea did, and the link waits
  // for the one it was made for until it runs out
  if (invite.label) {
    const { data: me, error: unread } = await db
      .from("users")
      .select("first_name")
      .eq("id", student.id)
      .maybeSingle();
    if (unread) throw unread;
    if (!sameLabel(invitedName(me?.first_name), invitedName(invite.label))) return false;
  }
  const { data, error } = await db
    .from("student_invites")
    .update({ declined_at: now.toISOString() })
    .eq("id", invite.id)
    .is("accepted_at", null)
    .is("declined_at", null)
    .is("revoked_at", null)
    .gt("expires_at", now.toISOString())
    .select("id");
  if (error) throw error;
  return Boolean(data?.length);
}

// ---------------------------------------------------------------- either side disconnects

/** Removes one parent-student link. The caller passes its own id as one side, from the session. */
export async function disconnectParentStudent(
  parentUserId: string,
  studentUserId: string,
  db: Db = untypedAdmin()
): Promise<boolean> {
  const { data, error } = await db
    .from("parent_student_links")
    .delete()
    .eq("parent_user_id", parentUserId)
    .eq("student_user_id", studentUserId)
    .select("parent_user_id");
  if (error) throw error;
  return Boolean(data?.length);
}

/** The parents a student is connected to, for the student's Settings and the parent portal. */
export async function connectedParents(
  studentUserId: string,
  db: Db = untypedAdmin(),
  /** Read for another parent (the parent portal): a parent with no name shows as "Parent", never by
   *  their email, except to themself. The student, who approved each one, sees the email. */
  viewer?: { parentUserId: string }
): Promise<{ id: string; name: string }[]> {
  const { data, error } = await db
    .from("parent_student_links")
    .select(
      "parent:users!parent_student_links_parent_user_id_fkey (id, first_name, last_name, email)"
    )
    .eq("student_user_id", studentUserId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  type P = {
    id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
  };
  return ((data ?? []) as { parent: P | P[] | null }[]).flatMap((r) => {
    const p = Array.isArray(r.parent) ? r.parent[0] : r.parent;
    if (!p) return [];
    const email = !viewer || viewer.parentUserId === p.id ? p.email : null;
    return [{ id: p.id, name: nameOf(p) || email || "Parent" }];
  });
}
