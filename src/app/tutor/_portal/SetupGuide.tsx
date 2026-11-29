"use client";

// The Zoom set-up guide (founder, 2026-11-30: "a great, picture-based, step-by-step guide to make
// setting it up for tutors easy"). One step a card, in order; each has a picture
// (ZoomPictures.tsx), two short lines at most and one action. A step ticks itself off when the
// set-up check sees it done (src/lib/tutor-portal/zoom-setup.ts); before Zoom is connected the
// tutor goes through them with Next. Opened from Account's Zoom tile and from a session's notes.
import { useState } from "react";
import type { SetupKey, SetupLine } from "@/lib/tutor-portal/zoom-setup";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { ZoomPicture } from "./ZoomPictures";
import t from "./tutor.module.css";

const COPY: Record<SetupKey, { title: string; lines: [string, string?]; alt: string }> = {
  plan: {
    title: "Have Zoom Pro or higher",
    lines: ["Cloud recording and transcripts come with any paid Zoom plan."],
    alt: "Zoom's plans, with Pro ringed",
  },
  cloud: {
    title: "Turn on Cloud Recording",
    lines: ["In Zoom, open Settings, then the Recording tab.", "Turn on Cloud Recording."],
    alt: "Zoom Settings, Recording tab, with the Cloud Recording switch ringed",
  },
  transcript: {
    title: "Turn on Create audio transcript",
    lines: ["Same page, under Advanced cloud recording settings.", "Tick it, then Save."],
    alt: "Advanced cloud recording settings, with Create audio transcript ringed",
  },
  auto: {
    title: "Record every meeting on its own",
    lines: ["Turn on Automatic recording.", "Choose Record in the cloud, then Save."],
    alt: "Automatic recording on, with Record in the cloud chosen",
  },
  connected: {
    title: "Connect Zoom to Karman",
    lines: ["Sign in to Zoom once.", "Karman then gets each session's transcript."],
    alt: "Karman's Account page, with Connect Zoom ringed",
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
  const first = Math.max(
    0,
    lines.findIndex((l) => l.state !== "ready")
  );
  const [at, setAt] = useState(first);
  const line = lines[at];
  const copy = COPY[line.key];
  const done = lines.filter((l) => l.state === "ready").length;
  const go = (n: number) => {
    tick();
    setAt(Math.min(lines.length - 1, Math.max(0, n)));
  };
  const soon = line.key === "connected" && !ready;

  return (
    <section className={`${t.glass} ${t.wide} ${t.guide}`} aria-labelledby="guide">
      <h2 id="guide">
        Zoom set-up
        <small>
          {done} of {lines.length} done
        </small>
      </h2>
      <div className={t.guideBar} aria-hidden>
        <span style={{ width: `${((at + 1) / lines.length) * 100}%` }} />
      </div>
      <div className={t.guideStep} key={line.key}>
        <ZoomPicture step={line.key} alt={copy.alt} />
        <div className={t.guideText}>
          <p className={t.mute}>
            Step {at + 1} of {lines.length}
            {line.state === "ready" && (
              <span className={t.tag} data-tone="good">
                Done
              </span>
            )}
            {line.state === "off" && (
              <span className={t.tag} data-tone="warn">
                Not yet
              </span>
            )}
          </p>
          <h3>{copy.title}</h3>
          {copy.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          <div className={t.actions}>
            {soon ? (
              <span className={t.tag} data-tone="accent">
                Coming soon
              </span>
            ) : line.state !== "ready" && line.fix ? (
              <a
                className={t.go}
                href={line.fix.href}
                {...(line.fix.href.startsWith("http")
                  ? { target: "_blank", rel: "noreferrer" }
                  : {})}
              >
                {line.fix.label}
              </a>
            ) : null}
          </div>
        </div>
      </div>
      <div className={t.guideNav}>
        <button type="button" className={t.plain} onClick={at === 0 ? onClose : () => go(at - 1)}>
          {at === 0 ? "Close" : "Back"}
        </button>
        <button
          type="button"
          className={t.soft}
          onClick={at === lines.length - 1 ? onClose : () => go(at + 1)}
        >
          {at === lines.length - 1 ? "Finish" : "Next"}
        </button>
      </div>
    </section>
  );
}
