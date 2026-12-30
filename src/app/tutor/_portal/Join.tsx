"use client";

// The way into one session, on its row on Today and in the banner. Never a dead button:
//   a Private session   the meeting Karman's booking made, one made now with Connect Zoom, or the tutor's own
//                       link (actionStartLink)
//   an own session      its Zoom link; a class: its meeting. Either falls back on the tutor's own link.
//   none of these       says what is missing, and opens Account, where it is added
import kit from "@/components/portal-kit/kit.module.css";
import type { TutorSession } from "@/lib/tutor-portal/types";
import type { Go } from "./go";
import { StartZoom } from "./StartZoom";
import { useConnections } from "./useConnections";

export function Join({ of, onGo, gold }: { of: TutorSession; onGo: Go; gold?: boolean }) {
  const zoom = useConnections().all.find((c) => c.service === "zoom")?.health;
  const makes = of.kind === "private" && !!zoom && zoom !== "off" && zoom !== "soon";
  if (!of.joinUrl && !makes)
    return (
      <button
        type="button"
        className={kit.quiet}
        aria-label={`Add Zoom link, to join ${of.who}`}
        onClick={() => onGo({ page: "account" })}
      >
        Add Zoom link
      </button>
    );
  if (of.kind === "private")
    return <StartZoom bookingId={of.id} quiet={!gold} label="Join" who={of.who} />;
  return (
    <a
      className={gold ? kit.go : kit.quiet}
      href={of.joinUrl!}
      target="_blank"
      rel="noreferrer"
      aria-label={`Join ${of.who}`}
    >
      Join
    </a>
  );
}
