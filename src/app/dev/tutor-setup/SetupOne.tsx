"use client";

// Design A of the setup, one at a time: one thing to do on the screen, with the picture of what it brings or of
// the switch to press beside it. Zoom's settings tick themselves off, and only one that is off is ever shown.
import { Head } from "@/app/tutor/_portal/Bits";
import { ZoomPicture } from "@/app/tutor/_portal/ZoomPictures";
import { glass, kit } from "@/components/portal-kit/kit";
import { Logo, Mark, TranscriptPicture, WeekPicture } from "./Bits";
import { EMAIL, NAME, SAY, useSetup, ZOOM_CHECKS, type At } from "./model";
import s from "./one.module.css";

const TITLE: Record<At, string> = {
  zoom: "Connect your Zoom",
  checking: "Checking your Zoom",
  fix: "Turn on the audio transcript",
  calendar: "Add your calendar",
  done: "You're all set",
};

export default function SetupOne({ at }: { at: At }) {
  const x = useSetup(at);
  const inZoom = x.now === "zoom" || x.now === "checking" || x.now === "fix";
  const places = [
    { name: "Zoom", done: !inZoom && x.zoomOn, here: inZoom },
    { name: "Calendar", done: !!x.cal, here: x.now === "calendar" },
    { name: "Done", done: x.now === "done", here: x.now === "done" },
  ];
  return (
    <div className={s.page}>
      <Head title="Set up" />
      <section className={`${glass} ${s.panel}`} aria-label={TITLE[x.now]}>
        <ul className={s.way}>
          {places.map((p) => (
            <li
              key={p.name}
              data-done={p.done || undefined}
              aria-current={p.here ? "step" : undefined}
            >
              {p.name}
              {p.done && <Mark state="on" size={18} />}
            </li>
          ))}
        </ul>
        <div className={s.words} key={x.now} aria-live="polite">
          <h2>{TITLE[x.now]}</h2>
          {x.now === "zoom" && (
            <>
              <p>{SAY.zoom}</p>
              <div className={s.acts}>
                <button type="button" className={kit.go} onClick={x.connectZoom}>
                  Connect Zoom
                </button>
                <button type="button" className={kit.quiet} onClick={x.skip}>
                  Skip for now
                </button>
              </div>
            </>
          )}
          {(x.now === "checking" || x.now === "fix") && (
            <>
              <p>{x.now === "fix" ? SAY.fix : `Connected as ${EMAIL}. ${SAY.checking}`}</p>
              {x.now === "fix" && (
                <div className={s.acts}>
                  <button type="button" className={kit.go} onClick={x.fixZoom}>
                    Open Zoom settings
                  </button>
                  <button type="button" className={kit.quiet} onClick={x.skip}>
                    Skip for now
                  </button>
                </div>
              )}
              <ul className={s.checks}>
                {ZOOM_CHECKS.map((c) => (
                  <li key={c.key} data-state={x.checks[c.key]}>
                    <Mark state={x.checks[c.key]} />
                    {c.label}
                  </li>
                ))}
              </ul>
            </>
          )}
          {x.now === "calendar" && (
            <>
              <p>
                {SAY.calendar} {SAY.oneWay}
              </p>
              <div className={s.picks}>
                {(["google", "microsoft", "apple"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={kit.quiet}
                    disabled={!!x.joining}
                    onClick={() => x.connectCal(c)}
                  >
                    <Logo of={c} size={28} />
                    {NAME[c]}
                    {x.joining === c && <Mark state="looking" />}
                  </button>
                ))}
              </div>
              <button type="button" className={`${kit.quiet} ${s.skip}`} onClick={x.skip}>
                Skip for now
              </button>
            </>
          )}
          {x.now === "done" && (
            <>
              <p>
                {x.zoomOn && x.cal && !x.skipped
                  ? SAY.done
                  : "You can add the rest in Account whenever you like."}
              </p>
              <ul className={s.checks}>
                {x.zoomOn && (
                  <li>
                    <Logo of="zoom" size={28} />
                    <span>
                      Zoom<small>{EMAIL}</small>
                    </span>
                  </li>
                )}
                {x.cal && (
                  <li>
                    <Logo of={x.cal} size={28} />
                    <span>
                      {NAME[x.cal]}
                      <small>
                        {x.cal === "apple"
                          ? "Your sessions show once Apple looks"
                          : "priya.teaches@example.com"}
                      </small>
                    </span>
                  </li>
                )}
              </ul>
              <div className={s.acts}>
                <a className={kit.go} href="/dev/tutor-setup">
                  Go to Today
                </a>
              </div>
            </>
          )}
        </div>
        <div className={s.art} key={`${x.now} art`}>
          {x.now === "fix" ? (
            <ZoomPicture
              step="transcript"
              alt="Zoom's Recording settings, with Create audio transcript turned on"
            />
          ) : inZoom ? (
            <TranscriptPicture />
          ) : (
            <WeekPicture empty={x.now === "calendar"} />
          )}
        </div>
      </section>
    </div>
  );
}
