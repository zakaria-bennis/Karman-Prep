"use client";

// The way into one session, on its row on Today and, as Join Meeting, on the banner. Never a dead button:
//   a Private session   the meeting Karman's booking made, one made now with Connect Zoom, or the tutor's own
//                       link (actionStartLink)
//   an own session      its Zoom link; a class: its meeting. Either falls back on the tutor's own link.
//   none of these       says what is missing, and opens Account, where it is added
import kit from "@/components/portal-kit/kit.module.css";
import type { Connection } from "@/lib/tutor-connections/health";
import type { TutorSession } from "@/lib/tutor-portal/types";
import type { Go } from "./go";
import { StartZoom } from "./StartZoom";
import { useConnections } from "./useConnections";
import s from "./today.module.css";

/** Whether there is a meeting to join, or one is made at the press. */
export function joinable(of: TutorSession, connections: readonly Connection[]): boolean {
  const zoom = connections.find((c) => c.service === "zoom")?.health;
  return !!of.joinUrl || (of.kind === "private" && !!zoom && zoom !== "off");
}

export function Join({
  of,
  onGo,
  banner,
  main,
}: {
  of: TutorSession;
  onGo: Go;
  /** On the picture: an outlined pill that says Join Meeting. */
  banner?: boolean;
  /** On the banner: the page's yellow button. */
  main?: boolean;
}) {
  const look = banner ? (main ? `${s.pill} ${s.main}` : s.pill) : kit.quiet;
  const label = banner ? "Join Meeting" : "Join";
  // a row on a phone keeps its room for the name
  const add = banner ? "Add Zoom link" : "Add link";
  if (!joinable(of, useConnections().all))
    return (
      <button
        type="button"
        className={look}
        aria-label={`${add}, to join ${of.who}`}
        onClick={() => onGo({ page: "account" })}
      >
        {add}
      </button>
    );
  if (of.kind === "private")
    return <StartZoom bookingId={of.id} look={look} label={label} who={of.who} />;
  return (
    <a
      className={look}
      href={of.joinUrl!}
      target="_blank"
      rel="noreferrer"
      aria-label={`${label}, ${of.who}`}
    >
      {label}
    </a>
  );
}
