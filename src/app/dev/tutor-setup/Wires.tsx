"use client";

// The picture both parts of design C are made of: Zoom, Karman and the calendar joined by a line each. A line is
// broken while nothing is joined, runs green once it is, and shows the way things go: transcripts in, sessions out.
import { Fragment, type ReactNode } from "react";
import { Fox } from "@/components/portal/Fox";
import { Logo } from "./Bits";
import type { Service } from "./model";
import s from "./wires.module.css";

export type Wire = "off" | "joining" | "on" | "unsure" | "broken";

export interface End {
  service: Service;
  wire: Wire;
  /** What stands under the icon. */
  under: ReactNode;
}

function Line({ wire, carries }: { wire: Wire; carries: string }) {
  return (
    <div className={s.wire} data-wire={wire}>
      <span>{carries}</span>
      <i aria-hidden="true">
        {wire === "broken" && (
          <svg viewBox="0 0 24 24" width={22} height={22}>
            <path d="M7 7l10 10M17 7L7 17" />
          </svg>
        )}
      </i>
    </div>
  );
}

function Spot({ children, under, name }: { children: ReactNode; under?: ReactNode; name: string }) {
  return (
    <div className={s.spot}>
      <span className={s.icon} aria-hidden="true">
        {children}
      </span>
      <b>{name}</b>
      {under && <div className={s.under}>{under}</div>}
    </div>
  );
}

export function Wires({
  zoom,
  cal,
  names,
}: {
  zoom: End;
  /** The calendar, or the three to choose from. */
  cal: End & { choices?: Service[] };
  names: { zoom: string; cal: string };
}) {
  return (
    <div className={s.wires}>
      <Spot name={names.zoom} under={zoom.under}>
        <Logo of="zoom" size={64} />
      </Spot>
      <Line wire={zoom.wire} carries="Transcripts" />
      <Spot name="Karman">
        <Fox size={76} />
      </Spot>
      <Line wire={cal.wire} carries="Sessions" />
      <Spot name={names.cal} under={cal.under}>
        {cal.choices ? (
          <span className={s.three}>
            {cal.choices.map((c) => (
              <Fragment key={c}>
                <Logo of={c} size={36} />
              </Fragment>
            ))}
          </span>
        ) : (
          <Logo of={cal.service} size={64} />
        )}
      </Spot>
    </div>
  );
}
