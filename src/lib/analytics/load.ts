// What Admin's Growth page shows of the visits we record. Server only; the page checks requireAdmin() first.
// The database counts people (visits_since, migration 20261223171000); the funnel and the minutes read the
// newest events, at most MAX_EVENTS of them.
import { untypedAdmin } from "@/lib/school/db";
import { ANALYTICS_TIME_ZONE, dayOf, dayRange, timeByFeature, type FeatureTime } from "./aggregate";
import { computeFunnel, type AnalyticsEvent, type FunnelRow } from "./funnel";
import { ANALYTICS_TABLE, pruneOldEvents } from "./server";

const PAGE = 1000;
const MAX_EVENTS = 50_000;

export interface Visits {
  /** Students active in the portal each day, the oldest first. */
  daily: { day: string; students: number }[];
  students: number;
  visitors: number;
  funnel: FunnelRow[];
  features: FeatureTime[];
}

interface EventRow {
  occurred_at: string;
  user_id: string | null;
  anonymous_id: string | null;
  session_id: string | null;
  surface: AnalyticsEvent["surface"];
  path: string | null;
  name: string;
  props: Record<string, unknown> | null;
}

async function newestEvents(since: string): Promise<AnalyticsEvent[]> {
  const events: AnalyticsEvent[] = [];
  for (let from = 0; from < MAX_EVENTS; from += PAGE) {
    const { data, error } = await untypedAdmin()
      .from(ANALYTICS_TABLE)
      .select("occurred_at, user_id, anonymous_id, session_id, surface, path, name, props")
      .gte("occurred_at", since)
      .order("occurred_at", { ascending: false })
      // two events at one moment keep one order from page to page
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`analytics read failed: ${error.message}`);
    const rows = (data ?? []) as EventRow[];
    for (const r of rows)
      events.push({
        at: r.occurred_at,
        userId: r.user_id,
        anonId: r.anonymous_id,
        sessionId: r.session_id,
        surface: r.surface,
        path: r.path,
        name: r.name,
        props: r.props ?? {},
      });
    if (rows.length < PAGE) break;
  }
  return events;
}

/** The last `days` calendar days in Central, today included. */
export async function loadVisits(days: number, now = new Date()): Promise<Visits> {
  void pruneOldEvents();
  const range = dayRange(days, now);
  const inRange = new Set(range);
  // from a day early: the first Central day starts before the same hour that many days ago
  const since = new Date(now.getTime() - (days + 1) * 86_400_000).toISOString();
  const [counted, all] = await Promise.all([
    untypedAdmin().rpc("visits_since", { p_first: range[0], p_zone: ANALYTICS_TIME_ZONE }),
    newestEvents(since),
  ]);
  if (counted.error) throw new Error(`visits count failed: ${counted.error.message}`);
  const seen = counted.data as {
    daily: Record<string, number>;
    students: number;
    visitors: number;
  };
  const events = all.filter((e) => inRange.has(dayOf(e.at)));
  return {
    daily: range.map((day) => ({ day, students: seen.daily[day] ?? 0 })),
    students: seen.students,
    visitors: seen.visitors,
    funnel: computeFunnel(events),
    features: timeByFeature(events),
  };
}
