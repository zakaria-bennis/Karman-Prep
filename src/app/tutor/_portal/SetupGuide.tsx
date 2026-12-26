"use client";

// The Zoom set-up guide (founder, 2026-11-30: "a great, picture-based, step-by-step guide to make
// setting it up for tutors easy"). One step a card, in order; each has a picture
// (ZoomPictures.tsx), two short lines at most and one action. A step ticks itself off when the
// set-up check sees it done (src/lib/tutor-portal/zoom-setup.ts); before Zoom is connected the
// tutor goes through them with Next. Opened from Account in a sheet; any step can be opened from the list.
import { useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import type { SetupKey, SetupLine } from "@/lib/tutor-portal/zoom-setup";
import { ZoomPicture } from "./ZoomPictures";
import s from "./guide.module.css";

const COPY: Record<SetupKey, { title: string; lines: [string, string?]; alt: string }> = {
  plan: {
    title: "Check your Zoom plan",
    lines: ["You need a paid Zoom plan (Pro or higher)."],
    alt: "Zoom's plans, with Pro picked out",
  },
  cloud: {
    title: "Turn on Cloud Recording",
    lines: ["In Zoom, open Settings, then the Recording tab.", "Turn on Cloud Recording."],
    alt: "Zoom Settings, Recording tab, with the Cloud Recording switch picked out",
  },
  transcript: {
    title: "Turn on Create audio transcript",
    lines: ["Same page, under Advanced cloud recording settings.", "Tick it, then Save."],
    alt: "Advanced cloud recording settings, with Create audio transcript picked out",
  },
  auto: {
    title: "Record every meeting on its own",
    lines: ["Turn on Automatic recording.", "Choose Record in the cloud, then Save."],
    alt: "Automatic recording on, with Record in the cloud chosen",
  },
  connected: {
    title: "Connect Zoom to Karman",
    lines: ["Sign in to Zoom once.", "Karman then gets each session's transcript."],
    alt: "Karman's Account page, with Connect Zoom picked out",
  },
  test: {
    title: "Run a one-minute test",
    lines: [
      "Start a meeting, talk for a minute, end it.",
      "This ticks off when the transcript arrives.",
    ],
    alt: "A test meeting recording, and its transcript arriving",
  },
};

const Check = () => (
  <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
    <path d="M4.500 10.500l3.500 3.500 7.500-8" />
  </svg>
);

export function SetupGuide({
  lines,
  ready,
  onClose,
}: {
  lines: SetupLine[];
  /** Karman's Zoom app is registered, so Connect works. */
  ready: boolean;
  onClose: () => void;
}) {
  const [at, setAt] = useState(() =>
    Math.max(
      0,
      lines.findIndex((l) => l.state !== "ready")
    )
  );
  const line = lines[at];
  const copy = COPY[line.key];
  const last = at === lines.length - 1;
  const soon = line.key === "connected" && !ready;

  return (
    <div className={s.guide}>
      <ol aria-label="Steps">
        {lines.map((l, i) => (
          <li key={l.key}>
            <button
              type="button"
              aria-current={i === at ? "step" : undefined}
              data-done={l.state === "ready" || undefined}
              onClick={() => setAt(i)}
            >
              <i>{l.state === "ready" ? <Check /> : i + 1}</i>
              <span>{l.label}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className={s.step} key={line.key}>
        <ZoomPicture step={line.key} alt={copy.alt} />
        <h3>{copy.title}</h3>
        {copy.lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
      <div className={s.nav}>
        {at > 0 && (
          <button type="button" className={kit.quiet} onClick={() => setAt(at - 1)}>
            Back
          </button>
        )}
        <span>
          {soon ? (
            <b>Coming soon</b>
          ) : line.state !== "ready" && line.fix ? (
            <a
              className={kit.go}
              href={line.fix.href}
              {...(line.fix.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
            >
              {line.fix.label}
            </a>
          ) : null}
          <button
            type="button"
            className={kit.quiet}
            onClick={() => (last ? onClose() : setAt(at + 1))}
          >
            {last ? "Finish" : "Next"}
          </button>
        </span>
      </div>
    </div>
  );
}
