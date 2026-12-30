// The picture beside the Private tutoring page's headline (founder, 2026-12-30: "Your own private tutor with an adaptive
// curriculum personalized for your student"; a picture must match its words). What the portals do, drawn with their own
// pieces: the skills the tutor takes from the student's misses (the tutor portal's Next lesson), and the student's week
// built from them (the Week of their homework). The same skills stand in both. No faces.
// Words: site-copy.ts, section 31. Styles: private.css (.pv-plan).
import { pairs } from "@/lib/marketing/site-copy-format";

type Kind = "math" | "reading" | "session";
const KIND: Record<string, Kind> = { M: "math", R: "reading", S: "session" };

/** "M Percentages" is a Math skill, "R" a Reading and Writing one, "S" a session with the tutor. */
const piece = (said: string) => ({ kind: KIND[said[0]], name: said.slice(2) });

const ICON: Record<Kind, string> = {
  math: "M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z",
  reading: "M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z",
  session: "M2.5 5.5h10v9h-10zM12.5 9l5-3v8l-5-3z",
};
function Icon({ kind }: { kind: Kind }) {
  return (
    <svg viewBox="0 0 20 20">
      <path d={ICON[kind]} />
    </svg>
  );
}

export default function Curriculum({ w }: { w: Record<string, string> }) {
  const skills = pairs(w.skills).map(([said, missed]) => ({ ...piece(said), missed }));
  const week = pairs(w.week).map(([day, work]) => ({ day, work: work.split(" + ").map(piece) }));
  // a skill's work arrives with its skill: what was missed most first, the sessions last
  const turn = (name: string) => {
    const i = skills.findIndex((k) => k.name === name);
    return i < 0 ? skills.length : i;
  };
  return (
    <div className="pv-plan" role="img" aria-label={w.alt}>
      <div className="pv-pane" aria-hidden="true">
        <b className="pv-pane-h">{w["skills title"]}</b>
        {skills.map((k, i) => (
          <p key={k.name} className="pv-miss" data-kind={k.kind} style={{ "--n": i } as object}>
            <Icon kind={k.kind} />
            <b>{k.name}</b>
            <span>{k.missed}</span>
          </p>
        ))}
      </div>
      <div className="pv-pane" aria-hidden="true">
        <b className="pv-pane-h">{w["week title"]}</b>
        <div className="pv-week">
          {week.map(({ day, work }) => (
            <div className="pv-day" key={day}>
              <small>{day}</small>
              {work.map((k) => (
                <p
                  key={k.name}
                  className="pv-work"
                  data-kind={k.kind}
                  style={{ "--n": turn(k.name) } as object}
                >
                  <Icon kind={k.kind} />
                  <span>{k.name}</span>
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
