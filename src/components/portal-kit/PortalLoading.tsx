// What a portal shows while the server reads its page (DESIGN.md 12: never a blank screen): the menu's
// glass and one tall panel, where the real ones will stand. The parent's, tutor's and admin's
// loading.tsx draw it.
// Its one sheet is its own, and it imports no portal sheet. A loading.tsx that imports a sheet the page
// uses too changes the order the page's sheets load in, and two rules of the same strength then swap
// winners: the parent's phone menu fell into its corner that way (2026-12-16, first-paint-navs.spec.ts).
// loading-sheets.test.ts holds the rule. When a load runs long, the jumping logo comes in over it
// (LoadingLogo, which brings only sheets of its own).
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import s from "./portalLoading.module.css";

const ROWS = { page: [28, 64, 64, 64, 64, 64], sheet: [28, 44, 44, 44, 44, 44, 44] };

/** The page area alone, for a portal whose menu stays on screen: `page` one tall panel of glass,
 *  `sheet` the rows alone, for a page that sits inside a pane of glass already. */
export function PageLoading({ kind = "page" }: { kind?: keyof typeof ROWS }) {
  return (
    <>
      <div className={s.page} data-kind={kind} aria-hidden="true" data-wait-fade>
        {ROWS[kind].map((height, i) => (
          <i key={i} className={s.bar} style={{ height }} />
        ))}
      </div>
      <LoadingLogo />
    </>
  );
}

/** The whole screen: the menu's empty glass, the title's place and the first panel. */
export function PortalLoading() {
  return (
    <div className={s.frame}>
      <div className={s.menu} aria-hidden="true" />
      <div className={s.main}>
        <span className={s.title} aria-hidden="true" data-wait-fade />
        <PageLoading />
      </div>
    </div>
  );
}
