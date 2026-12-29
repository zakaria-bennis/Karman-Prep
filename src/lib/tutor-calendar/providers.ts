// Writing the Karman calendar at Google and Microsoft. Only what Karman made is ever asked for.
import "server-only";
import { giveUp } from "@/lib/integrations/outside";
import type { CalendarEvent } from "./plan";
import { CalendarProblem, isProblem } from "./problem";
import type { CalendarProvider } from "./sign-in";

export interface EventRef {
  /** This connection's id: an event is never taken for one of an earlier connection. */
  row: string;
  sessionId: string;
  eventId: string | null;
  maybe: boolean;
}

export interface CalendarApi {
  makeCalendar(access: string, zone: string): Promise<string>;
  removeCalendar(access: string, calendar: string): Promise<void>;
  /** Asks only whether the Karman calendar is still there, which also tells whether Karman is still let in. */
  look(access: string, calendar: string): Promise<void>;
  /** Puts the event there as it should be, whatever is there now. Answers its id. */
  write(
    access: string,
    calendar: string,
    ref: EventRef,
    event: CalendarEvent,
    hash: string
  ): Promise<string>;
  remove(access: string, calendar: string, ref: EventRef): Promise<void>;
}

const NOTE = "Kept by Karman. To move or cancel it, use your Schedule in Karman.";
const ABOUT = "Your sessions from Karman. Move or cancel them in Karman.";
const text = (link: string | null) => (link ? `Join: ${link}\n\n${NOTE}` : NOTE);

type Said = { error?: { code?: string | number; status?: string; errors?: { reason?: string }[] } };

/** What an answer that isn't a success means. */
function problemOf(provider: CalendarProvider, res: Response, said: Said): CalendarProblem {
  const wait = Number(res.headers.get("retry-after"));
  const later = new CalendarProblem("later", res.status, wait > 0 ? wait * 1000 : 0);
  const reason = said.error?.errors?.[0]?.reason ?? "";
  switch (res.status) {
    case 401:
      return new CalendarProblem("expired", 401);
    case 403:
      // Google says "too many" with a 403 too, and also when its Calendar service is not switched on.
      // "forbidden": this calendar is no longer ours to write, so connecting again makes a new one
      if (provider === "google" && reason === "forbidden")
        return new CalendarProblem("deleted", 403);
      if (provider === "google" && reason !== "insufficientPermissions") return later;
      return new CalendarProblem("again", 403);
    case 404:
    case 410:
      return new CalendarProblem("gone", res.status);
    case 409:
      return new CalendarProblem("taken", 409);
    case 400:
      // Microsoft's word for a calendar of that name being there
      if (said.error?.code === "ErrorFolderExists") return new CalendarProblem("taken", 400);
      return new CalendarProblem("refused", 400);
    default:
      return res.status === 429 || res.status >= 500 || res.status === 408
        ? later
        : new CalendarProblem("refused", res.status);
  }
}

async function call<T>(
  provider: CalendarProvider,
  access: string,
  method: string,
  url: string,
  body?: unknown
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      signal: giveUp(),
      headers: {
        authorization: `Bearer ${access}`,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // no answer: it may or may not have been done
    throw new CalendarProblem("later");
  }
  const said = await res.json().catch(() => ({}));
  if (!res.ok) throw problemOf(provider, res, said as Said);
  return said as T;
}

const noCalendar = (e: unknown) => {
  throw isProblem(e, "gone") ? new CalendarProblem("deleted", e.status) : e;
};

/** Fine if it is gone already. */
const evenIfGone = (e: unknown) => {
  if (!isProblem(e, "gone")) throw e;
};

// ── Google ────────────────────────────────────────────────────
const G = "https://www.googleapis.com/calendar/v3/calendars";
const google: CalendarApi = {
  async makeCalendar(access, zone) {
    const made = await call<{ id: string }>("google", access, "POST", G, {
      summary: "Karman",
      description: ABOUT,
      timeZone: zone,
    });
    return made.id;
  },
  async removeCalendar(access, calendar) {
    try {
      await call("google", access, "DELETE", `${G}/${encodeURIComponent(calendar)}`);
    } catch (e) {
      if (!isProblem(e, "gone", "deleted")) throw e;
    }
  },
  async look(access, calendar) {
    const url = `${G}/${encodeURIComponent(calendar)}?fields=id`;
    await call("google", access, "GET", url).catch(noCalendar);
  },
  async write(access, calendar, ref, event, hash) {
    const events = `${G}/${encodeURIComponent(calendar)}/events`;
    const body = {
      status: "confirmed",
      summary: event.title,
      description: text(event.link),
      location: event.link ?? "",
      start: { dateTime: event.start, timeZone: event.zone },
      end: { dateTime: event.end, timeZone: event.zone },
      reminders: { useDefault: true },
    };
    const put = (id: string) => call("google", access, "PUT", `${events}/${id}`, body);
    // Google lets us name the event, so the same session can never be there twice
    const own = `kp${ref.sessionId.replaceAll("-", "")}`;
    // the second name is for an event the tutor deleted that Google won't bring back
    for (const id of [ref.eventId ?? own, `${own}r${hash}`]) {
      if (id === ref.eventId)
        try {
          await put(id);
          return id;
        } catch (e) {
          evenIfGone(e);
        }
      try {
        await call("google", access, "POST", events, { ...body, id });
        return id;
      } catch (e) {
        // nowhere to put it: the calendar itself is gone
        if (isProblem(e, "gone")) throw new CalendarProblem("deleted", e.status);
        if (!isProblem(e, "taken")) throw e;
      }
      try {
        await put(id);
        return id;
      } catch (e) {
        evenIfGone(e);
      }
    }
    throw new CalendarProblem("refused", 409);
  },
  async remove(access, calendar, ref) {
    const id = ref.eventId ?? `kp${ref.sessionId.replaceAll("-", "")}`;
    const url = `${G}/${encodeURIComponent(calendar)}/events/${id}`;
    await call("google", access, "DELETE", url).catch(evenIfGone);
  },
};

// ── Microsoft ─────────────────────────────────────────────────
const M = "https://graph.microsoft.com/v1.0/me";
/** Our own mark on each event, by which one whose answer never came is found again. */
const MARK = "String {5c1a8c0e-6f0b-4d0e-9a53-2d6a0a1f7b44} Name KarmanSession";
const NAMES = ["Karman", "Karman sessions", "Karman sessions 2", "Karman sessions 3"];

const outlookEvents = (calendar: string) => `${M}/calendars/${encodeURIComponent(calendar)}/events`;
const outlookMark = (ref: EventRef) => `${ref.row}:${ref.sessionId}`;

async function findOutlook(access: string, ref: EventRef): Promise<string | null> {
  const q = new URLSearchParams({
    $filter: `singleValueExtendedProperties/Any(ep: ep/id eq '${MARK}' and ep/value eq '${outlookMark(ref)}')`,
    $select: "id",
    $top: "1",
  });
  const found = await call<{ value: { id: string }[] }>(
    "microsoft",
    access,
    "GET",
    `${M}/events?${q}`
  );
  return found.value[0]?.id ?? null;
}

const microsoft: CalendarApi = {
  async makeCalendar(access) {
    // a calendar of that name that isn't ours is left alone
    for (const name of NAMES)
      try {
        const made = await call<{ id: string }>("microsoft", access, "POST", `${M}/calendars`, {
          name,
        });
        return made.id;
      } catch (e) {
        if (!isProblem(e, "taken")) throw e;
      }
    throw new CalendarProblem("refused", 409);
  },
  async removeCalendar(access, calendar) {
    const url = `${M}/calendars/${encodeURIComponent(calendar)}`;
    await call("microsoft", access, "DELETE", url).catch(evenIfGone);
  },
  async look(access, calendar) {
    const url = `${M}/calendars/${encodeURIComponent(calendar)}?$select=id`;
    await call("microsoft", access, "GET", url).catch(noCalendar);
  },
  async write(access, calendar, ref, event) {
    const at = (iso: string) => ({ dateTime: iso.slice(0, 19), timeZone: "UTC" });
    const body = {
      subject: event.title,
      body: { contentType: "text", content: text(event.link) },
      location: { displayName: event.link ?? "" },
      start: at(event.start),
      end: at(event.end),
    };
    const id = ref.eventId ?? (ref.maybe ? await findOutlook(access, ref) : null);
    if (id)
      try {
        await call("microsoft", access, "PATCH", `${M}/events/${encodeURIComponent(id)}`, body);
        return id;
      } catch (e) {
        evenIfGone(e);
      }
    try {
      const made = await call<{ id: string }>(
        "microsoft",
        access,
        "POST",
        outlookEvents(calendar),
        {
          ...body,
          singleValueExtendedProperties: [{ id: MARK, value: outlookMark(ref) }],
        }
      );
      return made.id;
    } catch (e) {
      return noCalendar(e);
    }
  },
  async remove(access, _calendar, ref) {
    const id = ref.eventId ?? (await findOutlook(access, ref));
    if (id)
      await call("microsoft", access, "DELETE", `${M}/events/${encodeURIComponent(id)}`).catch(
        evenIfGone
      );
  },
};

export const calendarApis: Record<CalendarProvider, CalendarApi> = { google, microsoft };
