"use client";

// What a portal shows while the server reads its page (DESIGN.md 12: never a blank screen): the menu's
// glass and the asked page's own panels, where the real ones will stand, on a phone and on every wider screen
// (loadingShapes.ts, LoadingWide.tsx), so nothing moves when it arrives. The parent's, tutor's and admin's
// loading.tsx draw it.
// Its sheets are its own, and it imports no portal sheet. A loading.tsx that imports a sheet the page
// uses too changes the order the page's sheets load in, and two rules of the same strength then swap
// winners: the parent's phone menu fell into its corner that way (2026-12-16, first-paint-navs.spec.ts).
// loading-sheets.test.ts holds the rule. When a load runs long, the hopping logo comes in over it
// (LoadingLogo, which brings only sheets of its own).
import { useSearchParams } from "next/navigation";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import { LoadingWide, nameVars } from "./LoadingWide";
import { shapeOf, type PortalName, type Shape } from "./loadingShapes";
import s from "./portalLoading.module.css";

const ROWS = [28, 44, 44, 44, 44, 44, 44];

/** The page area alone, for a portal whose menu stays on screen: the page's own panels, or, with no `shape`, rows
 *  alone, for a page that sits inside a pane of glass already. */
export function PageLoading({ shape }: { shape?: Shape }) {
  return (
    <>
      {shape ? (
        <div className={s.page} aria-hidden="true" data-wait-fade>
          <div className={s.panels}>
            {shape.panels.map((height, i) => (
              <i key={i} className={s.glass} style={{ height }} />
            ))}
          </div>
          <LoadingWide shape={shape} glass={s.glass} />
        </div>
      ) : (
        <div className={`${s.page} ${s.rows}`} aria-hidden="true" data-wait-fade>
          {ROWS.map((height, i) => (
            <i key={i} className={s.bar} style={{ height }} />
          ))}
        </div>
      )}
      <LoadingLogo />
    </>
  );
}

/** How many places each rail holds: its upper glass is as tall as they are. */
const MENU = { student: 6, parent: 5, tutor: 6, admin: 13 } as const;

/** The whole screen: the menu's empty glass, the title's place and the first panels. */
export function PortalLoading({ of: portal }: { of: PortalName }) {
  const shape = shapeOf(portal, useSearchParams()?.get("page"));
  return (
    <div className={s.frame}>
      <div className={s.menu} data-many={MENU[portal]} aria-hidden="true" />
      <div className={s.main} style={nameVars(shape)}>
        <span
          className={s.title}
          data-none={shape.pad?.name === 0 || undefined}
          aria-hidden="true"
          data-wait-fade
        />
        <PageLoading shape={shape} />
      </div>
    </div>
  );
}
