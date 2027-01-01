// The two short lists beside the lesson on Today: at most four students who need their teacher, each
// with the reason and the one thing to do about it; and the homework that is out.
import { count, outOf } from "@/components/portal-kit/format";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { SortIcon } from "@/app/dashboard/student/_portal/SortIcon";
import { AssignButton } from "./AssignRoom";
import { NudgeButton, type NudgeTo } from "./Nudge";
import type { PieceView } from "./Pieces";
import { Way } from "./Way";
import { Chevron, Who } from "./bits";
import { QUIET } from "./btn";
import s from "./school.module.css";
import t from "./today.module.css";

export interface NeedRow {
  seatId: string;
  classId: string;
  name: string;
  why: string;
  /** Quiet students get a nudge; one who is slipping is looked at first. */
  act: "nudge" | "see";
  /** When they were last nudged, while they cannot be again. */
  nudged: string | null;
}

/** The quiet students in one row, when there are too many to name. */
export interface QuietGroup {
  count: number;
  /** Those who can be nudged now, by class. */
  to: NudgeTo[];
}

export function NeedsYou({ rows, quiet }: { rows: readonly NeedRow[]; quiet: QuietGroup | null }) {
  return (
    <Panel title="Needs you">
      {rows.length || quiet ? (
        <ul className={t.rows}>
          {rows.map((x) => (
            <li key={x.seatId}>
              <Who name={x.name} />
              <span className={s.rowText}>
                <b>{x.name}</b>
                <small>{x.why}</small>
              </span>
              {x.act === "nudge" ? (
                <NudgeButton
                  classId={x.classId}
                  seatIds={[x.seatId]}
                  label="Nudge"
                  hears={`Nudge ${x.name}`}
                  sent={x.nudged ? `Nudged ${x.nudged}` : undefined}
                />
              ) : (
                <Way
                  href={`/school/classes/${x.classId}?student=${x.seatId}`}
                  className={QUIET}
                  label={`See more about ${x.name}`}
                >
                  See more
                </Way>
              )}
            </li>
          ))}
          {quiet && (
            <li>
              <span className={s.who} aria-hidden="true">
                {count(quiet.count)}
              </span>
              <span className={s.rowText}>
                <b>{count(quiet.count)} quiet students</b>
                <small>No practice for a week or more</small>
              </span>
              <NudgeButton
                classId={quiet.to[0]?.classId ?? ""}
                seatIds={quiet.to[0]?.seatIds ?? []}
                more={quiet.to.slice(1)}
                label="Nudge all"
                asks
                sent={quiet.to.length ? undefined : "Nudged today"}
              />
            </li>
          )}
        </ul>
      ) : (
        <Empty title="Nobody, today">No one has gone quiet, and no one is slipping.</Empty>
      )}
    </Panel>
  );
}

/** Homework shown on Today; the rest is one press away. */
const MOST_WORK = 4;

export function HomeworkOut({ pieces }: { pieces: readonly PieceView[] }) {
  return (
    <Panel
      title="Homework"
      action={
        pieces.length > MOST_WORK ? (
          <Way href="/school/homework" className={QUIET}>
            {/* no number: this is what is out or just late, and the page lists the finished work too */}
            See all
          </Way>
        ) : undefined
      }
    >
      {pieces.length ? (
        <ul className={t.rows}>
          {pieces.slice(0, MOST_WORK).map((x) => (
            <li key={x.id}>
              <Way
                href={`/school/homework/${x.id}`}
                className={t.work}
                data={{ kind: x.kind }}
                label={`${x.title}. ${x.line}. ${outOf(x.done, x.of)} done`}
              >
                <span className={t.sort}>
                  <SortIcon sort={x.test ? "trial" : "skill"} />
                </span>
                <span className={s.rowText}>
                  <b>{x.title}</b>
                  <small data-late={x.late || undefined}>{x.line}</small>
                </span>
                <span className={t.done}>
                  {outOf(x.done, x.of)}
                  <span> done</span>
                </span>
                <Chevron />
              </Way>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Nothing out" action={<AssignButton tone="quiet" />}>
          What you assign shows here with who has done it.
        </Empty>
      )}
    </Panel>
  );
}
