"use client";

// The made-up answers behind every design: the same tutor, the same steps and the same findings, so only the
// design differs. The words for a finding are the real ones where the real screen has them (health.ts).
import { useEffect, useState } from "react";

export type At = "zoom" | "checking" | "fix" | "calendar" | "done";
export type Found = "new" | "good" | "fix" | "unsure";
export type Cal = "google" | "microsoft" | "apple";
export type Service = "zoom" | Cal;
export type Check = "plan" | "cloud" | "transcript" | "auto";

export const NAME: Record<Service, string> = {
  zoom: "Zoom",
  google: "Google Calendar",
  microsoft: "Outlook",
  apple: "Apple Calendar",
};
export const EMAIL = "priya.shah@example.com";

export const ZOOM_CHECKS: { key: Check; label: string }[] = [
  { key: "plan", label: "Paid plan" },
  { key: "cloud", label: "Cloud Recording" },
  { key: "transcript", label: "Audio transcript" },
  { key: "auto", label: "Records on its own" },
];

export const SAY = {
  zoom: "Each session's transcript comes to Karman on its own. You need a paid Zoom plan.",
  checking: "This takes a few seconds.",
  fix: "In Zoom, turn on Create audio transcript and press Save. Karman checks again when you come back.",
  calendar: "Sessions you add, move or cancel in Karman change there too.",
  oneWay: "Karman doesn't read your other events.",
  apple: "Apple decides how often it looks for changes, so a new session can take a while to show.",
  done: "Your transcripts come in and your sessions go out on their own.",
};

/** Each check: found on, found off, being looked at, or not looked at yet. */
export type CheckState = "on" | "off" | "looking" | "later";

export interface Setup {
  /** What the tutor sees now. */
  now: At;
  zoomOn: boolean;
  checks: Record<Check, CheckState>;
  cal: Cal | null;
  /** The calendar being connected. */
  joining: Cal | null;
  connectZoom: () => void;
  fixZoom: () => void;
  connectCal: (cal: Cal) => void;
  skip: () => void;
  skipped: boolean;
}

const ORDER = ZOOM_CHECKS.map((c) => c.key);
const checksAt = (n: number, off: boolean): Record<Check, CheckState> =>
  Object.fromEntries(
    ORDER.map((k, i) => [
      k,
      i < n ? "on" : i > n ? "later" : off ? "off" : n < 0 ? "later" : "looking",
    ])
  ) as Record<Check, CheckState>;

/** Zoom's four settings answer one after another; the made-up tutor has the third one off at first. */
export function useSetup(at: At): Setup {
  const [now, setNow] = useState<At>(at);
  const [n, setN] = useState(
    { zoom: -1, checking: 1, fix: 2, calendar: ORDER.length, done: ORDER.length }[at]
  );
  const [mended, setMended] = useState(false);
  const [cal, setCal] = useState<Cal | null>(at === "done" ? "google" : null);
  const [joining, setJoining] = useState<Cal | null>(null);
  const [skipped, setSkipped] = useState(false);
  // a picture of the checking stands still; pressed, it goes on
  const [going, setGoing] = useState(false);

  useEffect(() => {
    if (now !== "checking" || !going) return;
    const wait = setTimeout(() => {
      if (n + 1 === ORDER.length) {
        setN(ORDER.length);
        setNow(cal ? "done" : "calendar");
      } else {
        setN(n + 1);
        if (ORDER[n + 1] === "transcript" && !mended) setNow("fix");
      }
    }, 800);
    return () => clearTimeout(wait);
  }, [now, n, going, mended, cal]);

  useEffect(() => {
    if (!joining) return;
    const wait = setTimeout(() => {
      setCal(joining);
      setJoining(null);
      if (n >= ORDER.length || skipped) setNow("done");
    }, 1000);
    return () => clearTimeout(wait);
  }, [joining, n, skipped]);

  return {
    now,
    zoomOn: n >= 0,
    checks: checksAt(n, now === "fix"),
    cal,
    joining,
    skipped,
    connectZoom: () => {
      setGoing(true);
      setN(0);
      setNow("checking");
    },
    fixZoom: () => {
      setMended(true);
      setGoing(true);
      setNow("checking");
    },
    connectCal: setJoining,
    skip: () => {
      setSkipped(true);
      setNow(now === "calendar" || cal ? "done" : "calendar");
    },
  };
}

/** What the last check found for one service. */
export interface Link {
  service: Service;
  health: "off" | "waiting" | "ok" | "unsure" | "fix" | "checking";
  account: string | null;
  plan: string | null;
  checked: string | null;
  sent: string | null;
  fix: { says: string; label: string } | null;
  /** Zoom's settings that are off. */
  off: Check[];
}

const none = (service: Service): Link => ({
  service,
  health: "off",
  account: null,
  plan: null,
  checked: null,
  sent: null,
  fix: null,
  off: [],
});
const zoom: Link = {
  ...none("zoom"),
  health: "ok",
  account: EMAIL,
  plan: "Paid plan",
  checked: "4 minutes ago",
};
const google: Link = {
  ...none("google"),
  health: "ok",
  account: "priya.teaches@example.com",
  checked: "4 minutes ago",
  sent: "2 hours ago",
};

const FOUND: Record<Found, Link[]> = {
  new: [none("zoom"), none("google"), none("microsoft"), none("apple")],
  good: [zoom, google, { ...none("apple"), health: "ok", checked: "1 hour ago" }],
  fix: [
    {
      ...zoom,
      health: "fix",
      off: ["transcript"],
      fix: {
        says: "Audio transcript is off in Zoom, so no transcripts come.",
        label: "Open Zoom settings",
      },
    },
    {
      ...google,
      health: "fix",
      checked: "yesterday at 6:40 PM",
      sent: "yesterday at 5:12 PM",
      fix: {
        says: "Google no longer lets Karman in, so new sessions don't show there.",
        label: "Connect again",
      },
    },
    none("apple"),
  ],
  unsure: [
    { ...zoom, health: "unsure", checked: "6 hours ago" },
    google,
    { ...none("apple"), health: "waiting" },
  ],
};

export function useLinks(found: Found) {
  const [all, setAll] = useState(FOUND[found]);
  const put = (service: Service, next: Partial<Link>) =>
    setAll((was) => was.map((l) => (l.service === service ? { ...l, ...next } : l)));
  const connect = (service: Service) => {
    put(service, { health: "checking", fix: null });
    setTimeout(() => {
      const good = { zoom, google, microsoft: { ...google, service }, apple: none(service) }[
        service
      ];
      put(service, {
        ...good,
        service,
        health: service === "apple" ? "waiting" : "ok",
        checked: service === "apple" ? null : "just now",
        off: [],
      });
      // one of Google and Outlook at a time
      if (service === "google" || service === "microsoft")
        setAll((was) =>
          was.filter((l) => l.service !== (service === "google" ? "microsoft" : "google"))
        );
    }, 1100);
  };
  const drop = (service: Service) => {
    put(service, none(service));
    if (service === "google" || service === "microsoft")
      setAll((was) =>
        (["zoom", "google", "microsoft", "apple"] as const).map(
          (x) => was.find((l) => l.service === x) ?? none(x)
        )
      );
  };
  const [checking, setChecking] = useState(false);
  const check = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      setAll((was) =>
        was.map((l) =>
          l.service !== "apple" && (l.health === "ok" || l.health === "unsure")
            ? { ...l, health: "ok" as const, checked: "just now" }
            : l
        )
      );
    }, 1200);
  };
  return { all, connect, drop, check, checking };
}
export type Links = ReturnType<typeof useLinks>;

/** When it was last looked at, in one short line. */
export function seenLine(l: Link): string | null {
  if (l.health === "checking") return "Checking";
  if (l.health === "waiting") return "Apple hasn't looked yet";
  if (!l.checked) return null;
  if (l.service === "apple") return `Apple last looked ${l.checked}`;
  if (l.health === "unsure") return `Last good check ${l.checked}`;
  return `${l.health === "fix" && l.service !== "zoom" ? "Last worked" : "Checked"} ${l.checked}`;
}
