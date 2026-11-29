"use client";

// A class's brief, the same four even tiles as one student's (founder, 2026-11-30): what the class
// missed most since the last class, the spread of their latest full-length exams, "Teach today"
// for the class, and the class's posts.
import { SKILLS72 } from "@/lib/skills/ids72";
import type { ClassView } from "@/lib/tutor-portal/class";
import { Empty } from "./Bits";
import { PlanTile, usePlan } from "./BriefTiles";
import { dayIn, useTutor } from "./tutorData";
import t from "./tutor.module.css";

const ID_OF = new Map(SKILLS72.map((s) => [s.name, s.id]));

/** 400 to 1600 across the strip. */
const at = (total: number) => `${Math.min(100, Math.max(0, ((total - 400) / 1200) * 100))}%`;

export function ClassPlanView({
  view,
  onAssign,
}: {
  view: ClassView;
  onAssign: (skillIds: string[]) => void;
}) {
  const { readOnly } = useTutor();
  const [plan, save, error] = usePlan(view.plan, { cohortId: view.id });
  const size = view.members.length;
  const planned = plan.map((p) => ID_OF.get(p.skill)).filter((x): x is string => !!x);
  return (
    <div className={t.split}>
      <section className={t.glass} aria-labelledby="cmissed">
        <h2 id="cmissed">
          Struggling with
          <small>Since the last class</small>
        </h2>
        {view.missed.length === 0 ? (
          <Empty
            title="Nothing missed"
            line="What the class gets wrong in practice shows here, the most students first."
          />
        ) : (
          <div className={t.gauges}>
            {view.missed.map((m) => (
              <div key={m.skill} className={t.gauge}>
                <span>{m.skill}</span>
                <i data-tone="warn">
                  <i style={{ width: `${(m.students / Math.max(1, size)) * 100}%` }} />
                </i>
                <b>
                  {m.students} of {size}
                </b>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className={t.glass} aria-labelledby="spread">
        <h2 id="spread">
          Last exams
          {view.spread && <small>Middle {view.spread.mid}</small>}
        </h2>
        {!view.spread ? (
          <Empty
            title="No exams yet"
            line="Each student's latest full-length score lands on this line after their first."
          />
        ) : (
          <>
            <div className={t.strip} aria-hidden>
              <i
                className={t.stripBand}
                style={{ left: at(view.spread.low), right: `calc(100% - ${at(view.spread.high)})` }}
              />
              {view.spread.each.map((e, i) => (
                <i key={`${e.name}${i}`} className={t.stripDot} style={{ left: at(e.total) }} />
              ))}
              <i className={t.stripMid} style={{ left: at(view.spread.mid) }} />
            </div>
            <div className={t.stripScale} aria-hidden>
              <span>400</span>
              <span>1000</span>
              <span>1600</span>
            </div>
            <div className={t.facts}>
              <div className={t.fact} data-tone="warn">
                <b>{view.spread.low}</b>
                <span>lowest</span>
              </div>
              <div className={t.fact} data-tone="accent">
                <b>{view.spread.mid}</b>
                <span>middle</span>
              </div>
              <div className={t.fact} data-tone="good">
                <b>{view.spread.high}</b>
                <span>highest</span>
              </div>
            </div>
            <ul className={t.scores}>
              {view.spread.each.map((e, i) => (
                <li key={`${e.name}${i}`}>
                  <span>{e.name}</span>
                  <b>{e.total}</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <PlanTile plan={plan} promised={null} readOnly={readOnly} save={save}>
        {!readOnly && planned.length > 0 && (
          <button type="button" className={t.soft} onClick={() => onAssign(planned)}>
            Assign these to the class
          </button>
        )}
        {error && <span className={t.err}>{error}</span>}
      </PlanTile>
      <section className={t.glass} aria-labelledby="chw">
        <h2 id="chw">Class posts</h2>
        {view.homework.length === 0 ? (
          <Empty
            title="Nothing posted yet"
            line="Homework you set for the whole class shows here."
          />
        ) : (
          <ul className={t.rows}>
            {view.homework.map((h) => (
              <li key={h.id} className={t.row} style={{ minHeight: 48 }}>
                <span className={t.rowText}>
                  <b>{h.title}</b>
                  <span>{h.dueAt ? `Due ${dayIn(h.dueAt)}` : "No due date"}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
