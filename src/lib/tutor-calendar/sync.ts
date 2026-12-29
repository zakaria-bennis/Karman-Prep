// Keeps a tutor's calendar as their Schedule in Karman says. Each run compares the two and changes only what
// differs, so a run that was cut off, or two asked for at once, leave nothing twice and nothing missing. A change
// marks the calendar as due in the same moment it is saved (the database's triggers); the run comes right after
// it in the background, and the two-minute job (api/cron/retry-failed-emails) finishes any that failed.
import "server-only";
import { changesFor, type KeptEvent } from "./plan";
import { CalendarProblem, isProblem } from "./problem";
import { calendarApis, type EventRef } from "./providers";
import { offeredCalendars, openTokens, renew, revoke, sealTokens, type Tokens } from "./sign-in";
import { calendarStore, type CalendarRow, type CalendarStore } from "./store";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** The longest one run works; the rest waits for the next. The Worker cuts off work half a minute after its
 *  answer, and a run is held for 90 seconds. */
const RUN_MS = 15_000;
/** At once with one calendar: Microsoft takes four. */
const AT_ONCE = 3;
/** Written down after this many. */
const BATCH = 12;
/** An unused permission ends by itself (Microsoft 90 days, Google six months), so it is used once a month. */
const RENEW_MS = 30 * DAY;
/** After a failure, by how many there were in a row. */
const WAITS = [1, 2, 5, 15, 60, 240, 720].map((m) => m * MINUTE);
/** Tries to take the calendar out at the provider before only our side is deleted: a day or so. */
const LEAVE_TRIES = 8;

/** Runs one tutor's calendar now, and again while changes come in. */
export async function syncTutorCalendar(
  tutorUserId: string,
  store: CalendarStore = calendarStore
): Promise<void> {
  if (offeredCalendars().length === 0) return;
  for (let round = 0; round < 3; round += 1) {
    const rows = await store.claim(tutorUserId, 2);
    if (rows.length === 0) return;
    for (const row of rows) await runCalendar(row, store);
  }
}

/** Runs the calendars that are due, for the two-minute job. Asks the database one small question when none is,
 *  and nothing at all while no provider is set up. Never throws. */
export async function runDueCalendars(store: CalendarStore = calendarStore): Promise<void> {
  if (offeredCalendars().length === 0) return;
  try {
    // at once, not one after another: a slow one holds up no other
    const rows = await store.claim(null, 3);
    await Promise.all(rows.map((row) => runCalendar(row, store, 12_000)));
  } catch (e) {
    console.error("[tutor-calendar]", e instanceof Error ? e.message : "failed");
  }
}

export async function runCalendar(
  row: CalendarRow,
  store: CalendarStore = calendarStore,
  runMs = RUN_MS
): Promise<void> {
  const now = Date.now();
  try {
    if (row.state !== "leaving" && !(await store.planActive(row.tutor_user_id))) {
      // the plan ended: as if they had disconnected
      await store.leave(row.tutor_user_id);
      row = { ...row, state: "leaving" };
    }
    if (row.state === "leaving") return await takeOut(row, store);
    const done = await bringUpToDate(row, store, now, now + runMs);
    // looked at once a day even with no change: a student's new name, a plan that ended
    const next = done ? DAY + Math.random() * 60 * MINUTE : 0;
    await store.finish(row, new Date(Date.now() + next), 0);
  } catch (e) {
    await afterFailure(row, store, e);
  }
}

async function afterFailure(row: CalendarRow, store: CalendarStore, e: unknown): Promise<void> {
  const problem = e instanceof CalendarProblem ? e : null;
  // never the answer or the account: only what kind of failure
  console.warn(
    `[tutor-calendar] ${row.provider} ${row.state}: ${problem ? problem.message : e instanceof Error ? e.message : "failed"}`
  );
  try {
    if (row.state === "on" && isProblem(e, "again", "expired"))
      return await store.askAgain(row.id, "refused");
    if (row.state === "on" && isProblem(e, "deleted"))
      return await store.askAgain(row.id, "deleted");
    if (
      row.state === "leaving" &&
      (isProblem(e, "again", "expired") || row.tries + 1 >= LEAVE_TRIES)
    )
      return await store.remove(row.id);
    const wait = Math.max(WAITS[Math.min(row.tries, WAITS.length - 1)], problem?.waitMs ?? 0);
    await store.finish(row, new Date(Date.now() + wait), Math.min(row.tries + 1, 1000));
  } catch (failed) {
    // the run's hold ends by itself, and it is still due
    console.error("[tutor-calendar]", failed instanceof Error ? failed.message : "failed");
  }
}

/** A way in that renews itself once when it has run out. */
async function wayIn(row: CalendarRow, store: CalendarStore) {
  const kept = openTokens(row.token_enc);
  if (!kept) throw new CalendarProblem("again");
  let tokens: Tokens = kept;
  let renewing: Promise<void> | null = null;
  const fresh = () =>
    (renewing ??= (async () => {
      tokens = await renew(row.provider, tokens);
      // Microsoft gives a new one each time; the old one works until it is saved
      await store.change(row.id, { token_enc: sealTokens(tokens) });
    })().finally(() => (renewing = null)));
  if (tokens.expires <= Date.now()) await fresh();
  return {
    tokens: () => tokens,
    async use<T>(job: (access: string) => Promise<T>): Promise<T> {
      const access = tokens.access;
      try {
        return await job(access);
      } catch (e) {
        if (!isProblem(e, "expired")) throw e;
        if (tokens.access === access) await fresh();
        return job(tokens.access);
      }
    },
  };
}

/** True when all of it is done; false when the time ran out first. */
async function bringUpToDate(
  row: CalendarRow,
  store: CalendarStore,
  nowMs: number,
  until: number
): Promise<boolean> {
  const api = calendarApis[row.provider];
  const [want, kept] = await Promise.all([
    store.wanted(row.tutor_user_id, nowMs),
    store.kept(row.id),
  ]);
  const { write, remove, forget } = changesFor(
    want.sessions,
    want.students,
    kept,
    want.zone,
    nowMs
  );
  await store.drop(row.id, forget);
  // nothing to change: the provider isn't asked at all, but for the monthly use of the permission
  const idle = (openTokens(row.token_enc)?.expires ?? 0) < nowMs - RENEW_MS;
  if (row.calendar_id && write.length === 0 && remove.length === 0 && !idle) return true;

  // renews what ran out, so an idle one is used by this alone
  const door = await wayIn(row, store);
  let calendar = row.calendar_id;
  if (!calendar) {
    calendar = await door.use((access) => api.makeCalendar(access, want.zone));
    await store.change(row.id, { calendar_id: calendar });
  }
  const home = calendar;
  const refOf = (x: { sessionId: string; eventId: string | null }, maybe: boolean): EventRef => ({
    row: row.id,
    sessionId: x.sessionId,
    eventId: x.eventId,
    maybe,
  });
  const jobs = [
    ...remove.map((r) => ({
      sessionId: r.sessionId,
      start: r.start,
      fresh: false,
      run: async (): Promise<KeptEvent | null> => {
        await door.use((access) => api.remove(access, home, refOf(r, !r.eventId)));
        return null;
      },
    })),
    ...write.map((w) => ({
      sessionId: w.sessionId,
      start: w.event.start,
      fresh: !w.eventId && !w.maybe,
      run: async (): Promise<KeptEvent | null> => ({
        sessionId: w.sessionId,
        eventId: await door.use((access) =>
          api.write(access, home, refOf(w, w.maybe), w.event, w.hash)
        ),
        hash: w.hash,
        start: w.event.start,
      }),
    })),
  ];
  let refused: unknown = null;
  for (let i = 0; i < jobs.length; i += BATCH) {
    if (Date.now() > until) {
      if (refused) throw refused;
      return false;
    }
    const batch = jobs.slice(i, i + BATCH);
    // written down first, so one whose answer never comes is looked for before it is made again
    await store.keep(
      row.id,
      batch
        .filter((j) => j.fresh)
        .map((j) => ({ sessionId: j.sessionId, eventId: null, hash: null, start: j.start }))
    );
    const done: KeptEvent[] = [];
    const out: string[] = [];
    let stop: unknown = null;
    const queue = [...batch];
    await Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        for (let job = queue.shift(); job && !stop; job = queue.shift())
          try {
            const now = await job.run();
            if (now) done.push(now);
            else out.push(job.sessionId);
          } catch (e) {
            // one they will never take doesn't hold up the others
            if (isProblem(e, "refused")) refused = e;
            else stop = e;
          }
      })
    );
    await store.keep(row.id, done);
    await store.drop(row.id, out);
    if (stop) throw stop;
  }
  if (refused) throw refused;
  return true;
}

/** Disconnected: the Karman calendar comes out, the permission is given back, and what we kept is deleted. */
async function takeOut(row: CalendarRow, store: CalendarStore): Promise<void> {
  const door = await wayIn(row, store);
  const calendar = row.calendar_id;
  if (calendar)
    await door.use((access) => calendarApis[row.provider].removeCalendar(access, calendar));
  if (!(await store.sameAccountLive(row))) await revoke(row.provider, door.tokens());
  await store.remove(row.id);
}
