// The parent portal: two of its real panels, the predicted score and what the student finished today, with no device
// round them (founder, 2026-12-28). They are cut out of the portal on one evening of a made-up student's program
// (scripts/dev/sales-page-shots.mjs), the same student and evening as the screens in the opening; the glass behind
// them is the page's own (.pgm-panel). Beside them, what a parent follows and does there.
import ByMode from "@/components/site/ByMode";

/** The panels, each picture's own size: the score as a laptop shows it and as a phone does (program-page.css picks). */
export const PANELS = [
  ["score", 563, 677],
  ["score-phone", 366, 583],
  ["today", 366, 675],
] as const;

export default function ParentPortal({
  title,
  sees,
  alt,
  today,
}: {
  title: string;
  /** What a parent can follow in the portal. */
  sees: string[];
  /** What the score shows, and what the day shows. */
  alt: string;
  today: string;
}) {
  return (
    <div className="pgm-portal">
      <div className="pgm-told">
        <h2 id="portal-h">{title}</h2>
        <ul className="pgm-sees">
          {sees.map((line) => (
            <li key={line}>
              <svg viewBox="0 0 22 22" aria-hidden="true">
                <path d="M4 11.500l4.800 4.800L18 6.500" />
              </svg>
              {line}
            </li>
          ))}
        </ul>
      </div>
      <div className="pgm-panels">
        {PANELS.map(([panel, width, height]) => (
          <div className="pgm-panel" data-panel={panel} key={panel}>
            <ByMode
              src={`/site/program/portal-${panel}`}
              alt={panel === "today" ? today : alt}
              width={width}
              height={height}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
