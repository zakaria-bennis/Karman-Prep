"use client";

// What a portal shows while the server reads its page (DESIGN.md 12: never a blank screen): the menu's
// glass and the page's panels, where the real ones will stand. On a phone those are the asked page's own
// (loadingShapes.ts), so nothing moves when it arrives; on a wider screen one tall panel. The parent's, tutor's and
// admin's loading.tsx draw it.
// Its one sheet is its own, and it imports no portal sheet. A loading.tsx that imports a sheet the page
// uses too changes the order the page's sheets load in, and two rules of the same strength then swap
// winners: the parent's phone menu fell into its corner that way (2026-12-16, first-paint-navs.spec.ts).
// loading-sheets.test.ts holds the rule. When a load runs long, the hopping logo comes in over it
// (LoadingLogo, which brings only sheets of its own).
import type { CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import { shapeOf, type PortalName, type Shape } from "./loadingShapes";
import s from "./portalLoading.module.css";

const ROWS = { page: [28, 64, 64, 64, 64, 64], sheet: [28, 44, 44, 44, 44, 44, 44] };

const vars = (v: Record<string, number | undefined>) =>
  Object.fromEntries(
    Object.entries(v).flatMap(([k, n]) => (n === undefined ? [] : [[k, `${n}px`]]))
  ) as CSSProperties;

/** The page area alone, for a portal whose menu stays on screen: `page` one tall panel of glass,
 *  `sheet` the rows alone, for a page that sits inside a pane of glass already. `shape` is the page's own, for
 *  a phone. */
export function PageLoading({ kind = "page", shape }: { kind?: keyof typeof ROWS; shape?: Shape }) {
  return (
    <>
      {shape && (
        <div className={s.panels} aria-hidden="true" data-wait-fade>
          {shape.panels.map((height, i) => (
            <i key={i} style={{ height }} />
          ))}
        </div>
      )}
      <div
        className={s.page}
        data-kind={kind}
        data-wide={shape ? "" : undefined}
        aria-hidden="true"
        data-wait-fade
      >
        {ROWS[kind].map((height, i) => (
          <i key={i} className={s.bar} style={{ height }} />
        ))}
      </div>
      <LoadingLogo />
    </>
  );
}

/** The whole screen: the menu's empty glass, the title's place and the first panels. */
export function PortalLoading({ of: portal }: { of: PortalName }) {
  const shape = shapeOf(portal, useSearchParams()?.get("page"));
  return (
    <div className={s.frame}>
      <div className={s.menu} aria-hidden="true" />
      <div className={s.main} style={vars({ "--gap": shape.gap, "--line": shape.line })}>
        <span
          className={s.title}
          style={vars({ "--name": shape.name })}
          aria-hidden="true"
          data-wait-fade
        />
        <PageLoading shape={shape} />
      </div>
    </div>
  );
}
