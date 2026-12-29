"use client";

// Design B of the setup, two checklists: Zoom and the calendar side by side, every line on the screen from the
// start and ticking itself off, in whichever order the tutor likes. A line that needs them opens in its place.
import type { ReactNode } from "react";
import { Head } from "@/app/tutor/_portal/Bits";
import { ZoomPicture } from "@/app/tutor/_portal/ZoomPictures";
import { glass, kit } from "@/components/portal-kit/kit";
import { Logo, Mark } from "./Bits";
import {
  EMAIL,
  NAME,
  SAY,
  useSetup,
  ZOOM_CHECKS,
  type At,
  type CheckState,
  type Service,
} from "./model";
import s from "./checklists.module.css";

function Line({
  state,
  name,
  note,
  children,
}: {
  state: CheckState;
  name: string;
  note?: string;
  children?: ReactNode;
}) {
  return (
    <li className={s.line} data-state={state}>
      <Mark state={state} size={26} />
      <div>
        <b>{name}</b>
        {note && <small>{note}</small>}
        {children}
      </div>
    </li>
  );
}

function Card({
  of,
  title,
  ready,
  children,
}: {
  of: Service[];
  title: string;
  ready: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`${glass} ${s.card}`} aria-label={title}>
      <header>
        <span className={s.logos}>
          {of.map((l) => (
            <Logo key={l} of={l} size={of.length > 1 ? 30 : 40} />
          ))}
        </span>
        <h2>{title}</h2>
        {ready && <b className={s.ready}>Ready</b>}
      </header>
      {children}
    </section>
  );
}

export default function SetupChecklists({ at }: { at: At }) {
  const x = useSetup(at);
  const zoomDone = ZOOM_CHECKS.every((c) => x.checks[c.key] === "on");
  const all = zoomDone && !!x.cal;
  return (
    <div className={s.page}>
      <Head title="Set up" />
      <div className={s.pair}>
        <Card of={["zoom"]} title="Zoom" ready={zoomDone}>
          <p>{SAY.zoom}</p>
          <ul aria-live="polite">
            <Line
              state={x.zoomOn ? "on" : "later"}
              name={x.zoomOn ? "Connected" : "Connect your account"}
              note={x.zoomOn ? EMAIL : undefined}
            >
              {!x.zoomOn && (
                <button type="button" className={kit.go} onClick={x.connectZoom}>
                  Connect Zoom
                </button>
              )}
            </Line>
            {ZOOM_CHECKS.map((c) => (
              <Line
                key={c.key}
                state={x.checks[c.key]}
                name={c.label}
                note={x.checks[c.key] === "off" ? SAY.fix : undefined}
              >
                {x.checks[c.key] === "off" && (
                  <>
                    <ZoomPicture
                      step="transcript"
                      alt="Zoom's Recording settings, with Create audio transcript turned on"
                    />
                    <button type="button" className={kit.go} onClick={x.fixZoom}>
                      Open Zoom settings
                    </button>
                  </>
                )}
              </Line>
            ))}
          </ul>
        </Card>
        <Card
          of={x.cal ? [x.cal] : ["google", "microsoft", "apple"]}
          title={x.cal ? NAME[x.cal] : "Calendar"}
          ready={!!x.cal}
        >
          <p>{SAY.calendar}</p>
          <ul aria-live="polite">
            <Line
              state={x.cal ? "on" : x.joining ? "looking" : "later"}
              name={x.cal ? "Connected" : x.joining ? `Opening ${NAME[x.joining]}` : "Choose yours"}
              note={x.cal === "apple" ? SAY.apple : x.cal ? "priya.teaches@example.com" : undefined}
            >
              {!x.cal && (
                <div className={s.picks}>
                  {(["google", "microsoft", "apple"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={kit.quiet}
                      disabled={!!x.joining}
                      onClick={() => x.connectCal(c)}
                    >
                      {NAME[c]}
                    </button>
                  ))}
                </div>
              )}
            </Line>
            <Line
              state={x.cal ? "on" : "later"}
              name={x.cal ? "6 coming sessions added" : "Your coming sessions are added"}
            />
          </ul>
          <p className={s.foot}>{SAY.oneWay}</p>
        </Card>
      </div>
      <div className={`${glass} ${s.end}`}>
        <p>
          <b>{all ? "You're all set." : "You can leave and finish later."}</b>{" "}
          {all ? SAY.done : "It's kept in Account."}
        </p>
        <a className={all ? kit.go : kit.quiet} href="/dev/tutor-setup">
          Go to Today
        </a>
      </div>
    </div>
  );
}
