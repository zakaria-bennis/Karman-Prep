import "server-only";
/*
 * What a Private family reads until there is a tutor (founder, 2026-12-30): "Matching you with a tutor", then
 * when the call is, or the way to pick one. The call belongs to the family: it may be the student's own, or that
 * of the parent who paid or is connected to them, and the student's page then says "your parent". The time is said
 * in the zone the call was booked in, never the reader's guess. A call or an order that only an email ties to
 * somebody is theirs when they have proved that address (auth/proven-emails.ts), never because their account carries it.
 */
import { livingOf } from "@/lib/auth/living";
import { sayCall } from "@/lib/calls/times";
import { PRIVATE_ORDER, firstName } from "@/lib/marketing/private-order-copy";
import { orders, ordersOfPayer, ordersOfStudent, sure, type Order } from "./store";

const W = PRIVATE_ORDER.wait;
/** A call this recent was the call: nobody is asked for another. */
const RECENT = 30 * 864e5;

export interface TutorWait {
  /** Ask them to pick a time. */
  pick: boolean;
  /** When the call or the first session is. */
  line: string | null;
  /** The call is this reader's own, to move or cancel. */
  mine: boolean;
}
type CallRow = { starts_at: string; zone: string; user_id: string | null; email: string };

/** "7 pm" the way his sentence says it: "7 PM". */
const say = (line: string, at: number, zone: string) =>
  sayCall(line, at, zone).replace(/(\d)(\s)([ap]m)\b/, (_, d, gap, m) => d + gap + m.toUpperCase());

/** The family's newest call still on: ahead, or not long past. */
async function callOf(
  ids: string[],
  emails: readonly string[],
  now: number
): Promise<CallRow | null> {
  const read = async (column: string, values: readonly string[]) =>
    values.length
      ? (sure(
          await orders()
            .from("private_calls")
            .select("starts_at, zone, user_id, email")
            .in(column, [...values])
            .is("canceled_at", null)
            .gt("starts_at", new Date(now - RECENT).toISOString())
            .order("starts_at", { ascending: false })
            .limit(1),
          "the call"
        ) as CallRow[])
      : [];
  const found = await Promise.all([read("user_id", ids), read("email", emails)]);
  return found.flat().sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0] ?? null;
}

/** Whoever reads it, with the addresses they have proved, in lower case. */
export interface Reader {
  id: string;
  emails: readonly string[];
}

/** The payer's address, where a call may have been booked before they had an account: the founder typed it on his
 *  link, and on the site it is the paying account's, once that account has proved it. */
async function payerEmails(o: Order): Promise<string[]> {
  if (o.for_self) return [];
  const email = o.payer_email.toLowerCase();
  if (o.made_for === "link") return [email];
  if (!o.payer_id) return [];
  const { clerk_id } = sure(
    await orders().from("users").select("clerk_id").eq("id", o.payer_id).single(),
    "the payer"
  ) as { clerk_id: string };
  return ((await livingOf([clerk_id])).get(clerk_id) ?? []).filter((e) => e === email);
}

function waitOf(
  call: CallRow | null,
  me: Reader & { parent: boolean; asked: boolean },
  order: Order | null,
  now: number
): TutorWait {
  const mine = !!call && (call.user_id === me.id || me.emails.includes(call.email));
  if (call && Date.parse(call.starts_at) > now)
    return {
      pick: false,
      mine,
      line: say(mine || me.parent ? W.you : W.parent, Date.parse(call.starts_at), call.zone),
    };
  const first = order?.first_session ? Date.parse(order.first_session) : 0;
  if (first > now) {
    const line = me.parent
      ? W.firstOf.replace("{name}", order!.students.map((s) => firstName(s.name)).join(" and "))
      : W.first;
    return { pick: false, mine: false, line: say(line, first, order!.zone || (call?.zone ?? "")) };
  }
  return { pick: me.asked && !call && order?.made_for !== "link", mine: false, line: null };
}

const quiet = async <T>(read: Promise<T>): Promise<T | null> =>
  read.catch((e) => {
    console.error("[private-orders] the wait for a tutor could not be read", e);
    return null;
  });
/** Said when nothing about the call could be read. */
const PLAIN: TutorWait = { pick: false, line: null, mine: false };

/** A student on Private with no tutor yet (the caller has checked). */
export async function studentWait(me: Reader, now = Date.now()): Promise<TutorWait> {
  const read = async () => {
    const [mine, links] = await Promise.all([
      ordersOfStudent(me.id),
      orders()
        .from("parent_student_links")
        .select("parent_user_id")
        .eq("student_user_id", me.id)
        .then((r) => sure(r, "the parents") as { parent_user_id: string }[]),
    ]);
    const order = mine.find((o) => o.paid_checkout) ?? null;
    const parents = [
      ...links.map((l) => l.parent_user_id),
      ...(order?.payer_id && order.payer_id !== me.id ? [order.payer_id] : []),
    ];
    const emails = [...me.emails, ...(order ? await payerEmails(order) : [])];
    const call = await callOf([me.id, ...parents], emails, now);
    const asked = order ? order.for_self : !parents.length;
    return waitOf(call, { ...me, parent: false, asked }, order, now);
  };
  return (await quiet(read())) ?? PLAIN;
}

/** A parent: null when nobody of theirs waits for a tutor. `child`: the open student, when they are on Private
 *  with no tutor yet and it was not bought by an order. */
export async function parentWait(
  me: Reader,
  child: { id: string; waits: boolean } | null,
  now = Date.now()
): Promise<{ wait: TutorWait | null; unjoined: Order[] }> {
  const read = async () => {
    const paid = (await ordersOfPayer(me)).filter(
      (o) => o.paid_checkout && !o.refunded_at && !o.for_self
    );
    const joined = paid.flatMap((o) => o.students.flatMap((s) => (s.user_id ? [s.user_id] : [])));
    const taught = joined.length
      ? new Set(
          (
            sure(
              await orders()
                .from("tutor_assignments")
                .select("student_user_id")
                .is("ended_at", null)
                .in("student_user_id", joined),
              "the tutors"
            ) as { student_user_id: string }[]
          ).map((t) => t.student_user_id)
        )
      : new Set<string>();
    const waiting = paid.find((o) =>
      o.students.some(
        (s) =>
          (!s.user_id || !taught.has(s.user_id)) && (!child || !s.user_id || s.user_id === child.id)
      )
    );
    const unjoined = paid.filter((o) => o.students.some((s) => !s.joined_at));
    if (!waiting && !child?.waits) return { wait: null, unjoined };
    const call = await callOf([me.id, ...(child ? [child.id] : [])], me.emails, now);
    return {
      wait: waitOf(call, { ...me, parent: true, asked: true }, waiting ?? null, now),
      unjoined,
    };
  };
  return (await quiet(read())) ?? { wait: child?.waits ? PLAIN : null, unjoined: [] };
}

const N = PRIVATE_ORDER.next;
/** What comes next in the email about Private hours just paid, while there is no tutor: the call, or picking it.
 *  `buyer`: the parent's account that paid; without one, the student's own purchase or a payer with no account
 *  (`own` false), who can still book a call as anybody can. The email goes to the very address it is looked up by, so
 *  nobody else reads what is found under it. */
export async function nextStep(p: {
  student: { id: string; email: string | null };
  buyer: { id: string; email: string | null } | null;
  own: boolean;
}): Promise<{ next: string; button: string; path: string } | null> {
  const reader = (u: { id: string; email: string | null }): Reader => ({
    id: u.id,
    emails: u.email ? [u.email.toLowerCase()] : [],
  });
  const wait = p.buyer
    ? (await parentWait(reader(p.buyer), { id: p.student.id, waits: true })).wait
    : p.own
      ? await studentWait(reader(p.student))
      : { pick: true, line: null, mine: false };
  if (wait?.line && wait.mine)
    return { next: wait.line, button: PRIVATE_ORDER.wait.change, path: "/call?c=mine" };
  if (wait?.pick)
    return { next: N.pick, button: N.button, path: p.buyer || p.own ? "/call?paid=1" : "/call" };
  return null;
}
