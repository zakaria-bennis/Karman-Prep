// What a tutor is told about each of their connections: is it working, whose account it is, when it was last
// seen, and, when something needs them, the one thing that mends it. Pure, so it is unit-tested. A question that
// got no answer is "unsure", never "fix": nothing is known to be wrong.
import { CONNECT, setupLines, ZOOM_PLANS, ZOOM_RECORDING } from "@/lib/tutor-portal/zoom-setup";
import type { SetupKey, ZoomFacts } from "@/lib/tutor-portal/zoom-setup";
import type { TutorCalendar } from "@/lib/tutor-portal/types";

/** How often each connection is looked at with nothing to change: a permission taken back, a setting turned off, a
 *  plan that ended. It also keeps a permission from running out unused (Zoom and Microsoft 90 days, Google six
 *  months). It is asked again as Today or Account opens. */
export const LOOK_EVERY_MS = 6 * 3_600_000;

export type Service = "zoom" | "google" | "microsoft" | "apple";
/** off: not connected. waiting: turned on, and no calendar app has read it yet. */
export type Health = "off" | "waiting" | "ok" | "unsure" | "fix";

export interface Connection {
  service: Service;
  health: Health;
  /** The email it belongs to; never known for Apple. */
  account: string | null;
  /** Zoom's plan. */
  plan: "paid" | "free" | null;
  /** When they last answered (Apple: when its app last read the link). */
  checkedAt: string | null;
  /** When a change last went to the calendar. */
  sentAt: string | null;
  /** What is wrong and what mends it: set for "fix" alone. */
  fix: { says: string; label: string; href: string } | null;
  /** Zoom's settings, each on, off or not known. */
  settings: { key: SetupKey; label: string; on: boolean | null }[];
}

export const SERVICE_NAME: Record<Service, string> = {
  zoom: "Zoom",
  google: "Google Calendar",
  microsoft: "Outlook",
  apple: "Apple Calendar",
};

const NOTHING = {
  account: null,
  plan: null,
  checkedAt: null,
  sentAt: null,
  fix: null,
  settings: [],
};

/** tutor_settings, as kept by zoom-check.ts. */
export interface ZoomKept {
  zoom_connected_at: string | null;
  zoom_account_email: string | null;
  zoom_check: ZoomFacts | null;
  zoom_checked_at: string | null;
  zoom_unsure_at: string | null;
  zoom_lost_at: string | null;
}

/** The settings the check watches, the most telling first: with no paid plan the others can't be turned on. */
const WATCHED: Partial<Record<SetupKey, { says: string; label: string; href: string }>> = {
  plan: {
    says: "This Zoom plan is free. Transcripts need a paid one.",
    label: "See Zoom plans",
    href: ZOOM_PLANS,
  },
  cloud: {
    says: "Cloud Recording is off in Zoom, so no transcripts come.",
    label: "Open Zoom settings",
    href: ZOOM_RECORDING,
  },
  transcript: {
    says: "Audio transcript is off in Zoom, so no transcripts come.",
    label: "Open Zoom settings",
    href: ZOOM_RECORDING,
  },
  auto: {
    says: "Zoom isn't set to record on its own, so a session can be missed.",
    label: "Open Zoom settings",
    href: ZOOM_RECORDING,
  },
};

export function zoomHealth(kept: ZoomKept | null): Connection {
  if (!kept?.zoom_connected_at)
    return {
      ...NOTHING,
      service: "zoom",
      health: kept?.zoom_lost_at ? "fix" : "off",
      account: kept?.zoom_lost_at ? kept.zoom_account_email : null,
      checkedAt: kept?.zoom_lost_at ?? null,
      fix: kept?.zoom_lost_at
        ? { says: "Zoom no longer lets Karman in.", label: "Connect again", href: CONNECT }
        : null,
    };
  const lines = setupLines({ ready: true, connected: true, facts: kept.zoom_check }).filter(
    (l) => l.key in WATCHED
  );
  const off = lines.find((l) => l.state === "off");
  const type = kept.zoom_check?.user?.type;
  return {
    ...NOTHING,
    service: "zoom",
    // what was seen to be off stays so until it is seen on
    health: off ? "fix" : kept.zoom_unsure_at || !kept.zoom_checked_at ? "unsure" : "ok",
    account: kept.zoom_account_email,
    plan: type === undefined ? null : type === 1 ? "free" : "paid",
    checkedAt: kept.zoom_checked_at,
    fix: off ? WATCHED[off.key]! : null,
    settings: lines.map((l) => ({
      key: l.key,
      label: l.label,
      on: l.state === "unknown" ? null : l.state === "ready",
    })),
  };
}

/** Google's or Outlook's, for one that is offered. */
export function calendarHealth(
  service: "google" | "microsoft",
  linked: TutorCalendar["linked"]
): Connection {
  if (linked?.provider !== service) return { ...NOTHING, service, health: "off" };
  const broken = linked.state === "refused" || linked.state === "deleted";
  return {
    ...NOTHING,
    service,
    health: broken ? "fix" : linked.state === "late" || linked.unsure ? "unsure" : "ok",
    account: linked.account,
    checkedAt: linked.checkedAt ?? null,
    sentAt: linked.sentAt ?? null,
    fix: broken
      ? {
          says:
            linked.state === "deleted"
              ? "The Karman calendar was deleted there."
              : `${service === "google" ? "Google" : "Microsoft"} no longer lets Karman in.`,
          label: "Connect again",
          href: `/api/tutor/calendar/${service}/start`,
        }
      : null,
  };
}

/** Apple's subscription link: all that is known is when an Apple calendar last read it. */
export function appleHealth(
  link: { fetchedAt: string | null; by: string | null } | null
): Connection {
  return {
    ...NOTHING,
    service: "apple",
    health: !link ? "off" : link.fetchedAt ? "ok" : "waiting",
    checkedAt: link?.fetchedAt ?? null,
  };
}

/** What Today says: only what is known to be broken. */
export const toFix = (all: readonly Connection[] | undefined) =>
  (all ?? []).filter((c) => c.health === "fix" && c.fix);
