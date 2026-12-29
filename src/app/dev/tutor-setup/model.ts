"use client";

// The made-up answers behind every design: the same tutor, the same steps and the same findings, so only the
// design differs. The words for a finding are the real ones where the real screen has them (health.ts).
import { useState } from "react";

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
  calendar: "Sessions you add, move or cancel in Karman change there too.",
  apple: "Apple decides how often it looks for changes, so a new session can take a while to show.",
};

/** A thing looked for: found on, found off, being looked at, or not looked at yet. */
export type CheckState = "on" | "off" | "looking" | "later";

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
