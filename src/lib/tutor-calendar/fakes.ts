// Stand-ins for the tests: Google's and Microsoft's calendars in memory, answered through a fake fetch, and the
// database's side as plain maps. No network, invented people.
import type { KeptEvent, PlannedSession } from "./plan";
import type { CalendarProvider } from "./sign-in";
import type { CalendarRow, CalendarStore } from "./store";

type Json = Record<string, unknown>;
export type FakeEvent = { id: string; calendar: string; gone: boolean; body: Json; mark?: string };

/** One provider's side. `fail` answers a request instead of the calendar: a status, or "stall" (it is done, but
 *  no answer comes). */
export function fakeProvider(provider: CalendarProvider) {
  const calendars = new Map<string, string>();
  const events: FakeEvent[] = [];
  const calls: string[] = [];
  const revoked: string[] = [];
  const state = {
    access: "access-1",
    grant: true,
    fail: null as ((method: string, path: string, n: number) => number | "stall" | null) | null,
    failBody: {} as Json,
    retryAfter: "",
  };
  let made = 0;
  let renewed = 1;
  const answer = (status: number, body: Json = {}) =>
    new Response(status === 204 ? null : JSON.stringify(body), {
      status,
      headers: state.retryAfter ? { "retry-after": state.retryAfter } : {},
    });
  const there = (id: string) => events.find((e) => e.id === id && !e.gone);

  const google = (method: string, path: string, body: Json) => {
    const [, calendar, , event] = path.split("/").map(decodeURIComponent);
    if (path === "calendars") {
      const id = `cal-${(made += 1)}`;
      calendars.set(id, String(body.summary));
      return answer(200, { id });
    }
    if (!calendars.has(calendar)) return answer(404);
    if (!path.includes("/events") && method === "GET") return answer(200, { id: calendar });
    if (!path.includes("/events")) {
      calendars.delete(calendar);
      return answer(204);
    }
    if (method === "POST") {
      if (events.some((e) => e.id === body.id && e.calendar === calendar)) return answer(409);
      events.push({ id: String(body.id), calendar, gone: false, body });
      return answer(200, { id: body.id });
    }
    const one = events.find((e) => e.id === event && e.calendar === calendar);
    if (!one) return answer(404);
    if (method === "DELETE") {
      if (one.gone) return answer(410);
      one.gone = true;
      return answer(204);
    }
    Object.assign(one, { gone: false, body });
    return answer(200, { id: one.id });
  };

  const microsoft = (method: string, path: string, body: Json, q: URLSearchParams) => {
    const parts = path.split("/").map(decodeURIComponent);
    if (method === "GET" && parts[0] === "calendars")
      return calendars.has(parts[1]) ? answer(200, { id: parts[1] }) : answer(404);
    if (method === "GET") {
      const mark = q.get("$filter")!.match(/ep\/value eq '([^']+)'/)![1];
      return answer(200, {
        value: events.filter((e) => e.mark === mark && !e.gone).map((e) => ({ id: e.id })),
      });
    }
    if (parts[0] === "calendars" && parts.length === 1) {
      if ([...calendars.values()].includes(String(body.name)))
        return answer(400, { error: { code: "ErrorFolderExists" } });
      const id = `cal/${(made += 1)}`;
      calendars.set(id, String(body.name));
      return answer(201, { id });
    }
    if (parts[0] === "calendars") {
      if (!calendars.has(parts[1])) return answer(404);
      if (method === "DELETE") {
        calendars.delete(parts[1]);
        return answer(204);
      }
      const props = body.singleValueExtendedProperties as { value: string }[];
      const id = `ev/${(made += 1)}`;
      events.push({ id, calendar: parts[1], gone: false, body, mark: props[0].value });
      return answer(201, { id });
    }
    const one = there(parts[1]);
    if (!one) return answer(404);
    if (method === "DELETE") one.gone = true;
    else one.body = body;
    return answer(method === "DELETE" ? 204 : 200, { id: one.id });
  };

  const fetch = async (input: string | URL, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input));
    const method = init.method ?? "GET";
    if (/token$/.test(url.pathname)) {
      calls.push("token");
      if (!state.grant) return answer(400, { error: "invalid_grant" });
      renewed += 1;
      state.access = `access-${renewed}`;
      return answer(200, {
        access_token: state.access,
        refresh_token: "refresh-2",
        expires_in: 3600,
      });
    }
    if (/revoke$/.test(url.pathname)) {
      revoked.push(String((init.body as URLSearchParams).get("token")));
      return answer(200);
    }
    const path = url.pathname.replace(/^\/(calendar\/v3|v1\.0\/me)\//, "");
    const n = calls.push(`${method} ${path}`);
    if ((init.headers as Record<string, string>).authorization !== `Bearer ${state.access}`)
      return answer(401);
    const fail = state.fail?.(method, path, n) ?? null;
    if (typeof fail === "number") return answer(fail, state.failBody);
    const body = init.body ? (JSON.parse(String(init.body)) as Json) : {};
    const said =
      provider === "google"
        ? google(method, path, body)
        : microsoft(method, path, body, url.searchParams);
    if (fail === "stall") throw new DOMException("no answer", "TimeoutError");
    return said;
  };
  return {
    calendars,
    events,
    calls,
    revoked,
    state,
    fetch,
    shown: () => events.filter((e) => !e.gone),
  };
}

/** The database's side, for one tutor. */
export function fakeStore(row: Partial<CalendarRow>) {
  const world = {
    row: {
      id: "row-1",
      tutor_user_id: "tutor",
      account_email: "priya@example.com",
      calendar_id: null,
      state: "on",
      why: null,
      tries: 0,
      sync_at: "due",
      claimed_until: "held",
      ...row,
    } as (CalendarRow & { why: string | null }) | null,
    active: true,
    sessions: [] as PlannedSession[],
    students: new Map<string, string | null>([["ethan", "Ethan"]]),
    kept: new Map<string, KeptEvent>(),
    next: null as Date | null,
    sameAccount: false,
  };
  const set = (fields: object) => {
    if (world.row) world.row = { ...world.row, ...fields };
  };
  const store: CalendarStore = {
    claim: async () => (world.row ? [world.row] : []),
    finish: async (_row, next, tries) => {
      world.next = next;
      set({ tries });
    },
    planActive: async () => world.active,
    wanted: async () => ({ zone: "UTC", sessions: world.sessions, students: world.students }),
    kept: async () => [...world.kept.values()],
    keep: async (_id, events) => events.forEach((e) => world.kept.set(e.sessionId, e)),
    drop: async (_id, ids) => ids.forEach((id) => world.kept.delete(id)),
    change: async (_id, fields) => set(fields),
    askAgain: async (_id, why) => set({ state: "again", why, token_enc: null }),
    leave: async () => set({ state: "leaving" }),
    remove: async () => void (world.row = null),
    sameAccountLive: async () => world.sameAccount,
  };
  return { world, store };
}
