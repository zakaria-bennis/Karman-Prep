// Days, and minutes spent in each part of the portal, for Admin's Growth page (aggregate.test.ts). Pure.
import { featureOf } from "./shared";
import { identityMap, personOf, type AnalyticsEvent } from "./funnel";

/** Days are US Central calendar days (the founder and most families are in the US). */
export const ANALYTICS_TIME_ZONE = "America/Chicago";
const dayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: ANALYTICS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function dayOf(iso: string | Date): string {
  return dayFmt.format(typeof iso === "string" ? new Date(iso) : iso);
}

/** The last `days` calendar days ending today, oldest first. */
export function dayRange(days: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) out.push(dayOf(new Date(now.getTime() - i * 86_400_000)));
  return [...new Set(out)];
}

const seconds = (e: AnalyticsEvent) =>
  e.name === "page_time" && typeof e.props.seconds === "number" ? e.props.seconds : 0;

export interface FeatureTime {
  feature: string;
  minutes: number;
  people: number;
}

/** Minutes spent in each portal feature (active, visible time). */
export function timeByFeature(events: AnalyticsEvent[]): FeatureTime[] {
  const ids = identityMap(events);
  const map = new Map<string, { s: number; p: Set<string> }>();
  for (const e of events) {
    if (e.surface !== "portal" || !e.path) continue;
    const s = seconds(e);
    if (!s) continue;
    const f = featureOf(e.path);
    const m = map.get(f) ?? { s: 0, p: new Set<string>() };
    m.s += s;
    const who = personOf(e, ids);
    if (who) m.p.add(who);
    map.set(f, m);
  }
  return [...map.entries()]
    .map(([feature, m]) => ({ feature, minutes: Math.round(m.s / 6) / 10, people: m.p.size }))
    .sort((a, b) => b.minutes - a.minutes);
}
