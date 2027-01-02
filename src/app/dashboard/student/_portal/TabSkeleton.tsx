// What a tab shows while its code loads or before the browser has started the page (DESIGN.md 12): its
// panels of glass where the real ones will stand, the same sizes, so the page does not jump when the
// tab arrives (founder, 2026-12-04: the blank screen then the jump on a phone). No hooks: the server
// draws it too (app/dashboard/student/loading.tsx).
import { shapeOf } from "@/components/portal-kit/loadingShapes";
import hw from "./homework.module.css";
import lib from "./library.module.css";
import s from "./tabSkeleton.module.css";

const rows = (heights: number[]) =>
  heights.map((h, i) => <i key={i} className={s.bar} style={{ height: h }} />);

/** `tab` picks the layout: Homework's side panel and day; any other tab one tall panel of rows, and on a phone that
 *  tab's own panels (loadingShapes.ts).
 *  `quiet` when something else on screen already says "Loading" (the loading logo, in loading.tsx), so
 *  a screen reader hears it once. */
export function TabSkeleton({ tab, quiet = false }: { tab: string; quiet?: boolean }) {
  const say = quiet
    ? ({ "aria-hidden": true } as const)
    : ({ role: "status", "aria-label": "Loading" } as const);
  if (tab === "homework")
    return (
      <div className={`${lib.library} ${hw.homework}`} {...say} data-wait-fade>
        <div className={`${lib.glass} ${hw.side}`}>
          <i className={`${s.dot} ${s.ring}`} />
          <div className={s.words}>
            <i className={s.bar} style={{ width: "60%", height: 26 }} />
            <i className={s.bar} style={{ width: "45%", height: 16 }} />
          </div>
        </div>
        <div className={`${lib.glass} ${hw.main} ${s.tall}`}>{rows([44, 44, 72, 72, 72])}</div>
      </div>
    );
  const { gap = 20, inset = 0, panels } = shapeOf("student", tab);
  return (
    <div className={lib.library} {...say} data-wait-fade>
      {panels.map((height, i) => (
        <div
          key={i}
          className={`${lib.glass} ${s.panel}`}
          style={{
            height,
            marginInline: inset,
            marginTop: i ? 0 : gap - 20,
            borderRadius: inset ? 24 : undefined,
          }}
        />
      ))}
      <div className={`${lib.glass} ${s.tall} ${s.wide}`}>{rows([28, 64, 64, 64, 64, 64])}</div>
    </div>
  );
}
