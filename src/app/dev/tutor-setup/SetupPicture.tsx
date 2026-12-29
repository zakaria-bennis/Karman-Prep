"use client";

// Design C of the setup, the picture: Zoom, Karman and the calendar with a line to join between each. The one
// thing to do now stands under the picture, and the line joins as it is done.
import { Head } from "@/app/tutor/_portal/Bits";
import { ZoomPicture } from "@/app/tutor/_portal/ZoomPictures";
import { glass, kit } from "@/components/portal-kit/kit";
import { Logo, Mark } from "./Bits";
import { EMAIL, NAME, SAY, useSetup, ZOOM_CHECKS, type At } from "./model";
import { Wires } from "./Wires";
import s from "./picture.module.css";

export default function SetupPicture({ at }: { at: At }) {
  const x = useSetup(at);
  const zoomDone = ZOOM_CHECKS.every((c) => x.checks[c.key] === "on");
  return (
    <div className={s.page}>
      <Head title="Set up" />
      <section className={`${glass} ${s.panel}`} aria-label="Set up">
        <Wires
          names={{ zoom: "Zoom", cal: x.cal ? NAME[x.cal] : "Your calendar" }}
          zoom={{
            service: "zoom",
            wire: zoomDone ? "on" : x.now === "checking" ? "joining" : x.zoomOn ? "broken" : "off",
            under: x.zoomOn && EMAIL,
          }}
          cal={{
            service: x.cal ?? "google",
            choices: x.cal ? undefined : ["google", "microsoft", "apple"],
            wire: x.cal ? "on" : x.joining ? "joining" : "off",
            under: x.cal && (x.cal === "apple" ? "On your devices" : "priya.teaches@example.com"),
          }}
        />
        <div className={s.now} key={x.now} aria-live="polite">
          {x.now === "zoom" && (
            <>
              <div>
                <h2>Connect your Zoom</h2>
                <p>{SAY.zoom}</p>
              </div>
              <div className={s.acts}>
                <button type="button" className={kit.quiet} onClick={x.skip}>
                  Skip for now
                </button>
                <button type="button" className={kit.go} onClick={x.connectZoom}>
                  Connect Zoom
                </button>
              </div>
            </>
          )}
          {x.now === "checking" && (
            <>
              <div>
                <h2>Checking your Zoom</h2>
                <p>{SAY.checking}</p>
              </div>
              <ul className={s.checks}>
                {ZOOM_CHECKS.map((c) => (
                  <li key={c.key}>
                    <Mark state={x.checks[c.key]} />
                    {c.label}
                  </li>
                ))}
              </ul>
            </>
          )}
          {x.now === "fix" && (
            <>
              <div>
                <h2>Turn on the audio transcript</h2>
                <p>{SAY.fix}</p>
                <div className={s.acts}>
                  <button type="button" className={kit.go} onClick={x.fixZoom}>
                    Open Zoom settings
                  </button>
                  <button type="button" className={kit.quiet} onClick={x.skip}>
                    Skip for now
                  </button>
                </div>
              </div>
              <ZoomPicture
                step="transcript"
                alt="Zoom's Recording settings, with Create audio transcript turned on"
              />
            </>
          )}
          {x.now === "calendar" && (
            <>
              <div>
                <h2>Add your calendar</h2>
                <p>
                  {SAY.calendar} {SAY.oneWay}
                </p>
              </div>
              <div className={s.picks}>
                {(["google", "microsoft", "apple"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={kit.quiet}
                    disabled={!!x.joining}
                    onClick={() => x.connectCal(c)}
                  >
                    <Logo of={c} size={24} />
                    {NAME[c]}
                  </button>
                ))}
                <button type="button" className={kit.quiet} onClick={x.skip}>
                  Skip for now
                </button>
              </div>
            </>
          )}
          {x.now === "done" && (
            <>
              <div>
                <h2>You&apos;re all set</h2>
                <p>
                  {zoomDone && x.cal
                    ? SAY.done
                    : "You can add the rest in Account whenever you like."}
                </p>
              </div>
              <div className={s.acts}>
                <a className={kit.go} href="/dev/tutor-setup">
                  Go to Today
                </a>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
