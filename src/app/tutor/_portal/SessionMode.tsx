"use client";

// Session mode: Start on Zoom, the plan to tick off as it is taught, and the student's missed
// questions one at a time in the Mistake Log's own question view (the one the student knows), large
// enough to share on screen. "End session" opens the status page (StatusPage.tsx).
//   ?student=<clerk id>&session=<booking id>   a Private session
//   ?student=<clerk id>&session=review          going through misses with no booking
import { useEffect, useMemo, useState } from "react";
import { QuestionView } from "@/app/dashboard/student/_portal/MistakeLogViews";
import { fromReal, type Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { buildSkills } from "@/app/dashboard/student/_portal/skills72";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import mlog from "@/app/dashboard/student/_portal/mistakeLog.module.css";
import { Empty, Head } from "./Bits";
import type { Go } from "./go";
import { usePlan } from "./BriefTiles";
import { StartZoom } from "./StartZoom";
import StatusPage from "./StatusPage";
import { useStudentView } from "./useStudentView";
import type { StudentView } from "@/lib/tutor-portal/types";
import t from "./tutor.module.css";

function PlanChips({ clerkId, view }: { clerkId: string; view: StudentView }) {
  const [plan, save, error] = usePlan(view.plan, { studentClerkId: clerkId });
  if (plan.length === 0) return null;
  return (
    <nav className={`${t.glass} ${t.queue}`} aria-label="Teach today">
      {/* a failed save puts the chip back; say so, as the brief does */}
      {error && (
        <span className={t.err} role="status">
          {error}
        </span>
      )}
      {plan.map((p, i) => (
        <button
          key={p.skill}
          type="button"
          className={t.planChip}
          aria-pressed={p.covered}
          onClick={() => {
            save(plan.map((x, k) => (k === i ? { ...x, covered: !x.covered } : x)));
          }}
        >
          {p.covered ? "✓ " : ""}
          {p.skill}
        </button>
      ))}
    </nav>
  );
}

export default function SessionMode({
  clerkId,
  bookingId,
  openNote,
  onGo,
}: {
  clerkId: string;
  bookingId: string;
  openNote: boolean;
  onGo: Go;
}) {
  const [got, again] = useStudentView(clerkId);
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [note, setNote] = useState(openNote);
  const real = bookingId !== "review";

  const view = got.state === "ready" ? got.view : null;
  const queue: Asked[] = useMemo(() => {
    if (!view) return [];
    const all = fromReal(view.student.sittings ?? [], buildSkills(view.skills)).flatMap(
      (s) => s.asked
    );
    const byId = new Map(all.map((q) => [q.id, q]));
    const picked = view.brief.queue.map((id) => byId.get(id)).filter((q): q is Asked => !!q);
    return picked.length > 0
      ? picked
      : all.filter((q) => !q.right && view.student.days - q.day <= 14).slice(0, 12);
  }, [view]);
  const q = queue[at];
  useEffect(() => {
    if (q) setSeen((s) => (s.has(q.id) ? s : new Set(s).add(q.id)));
  }, [q]);

  const back = { label: view?.first ?? "Student", go: () => onGo({ student: clerkId }) };
  if (got.state === "loading")
    return (
      <div className={t.page}>
        <Head title="Session" back={back} />
        <div className={t.skeleton} style={{ height: 420 }} />
      </div>
    );
  if (got.state === "error" || !view)
    return (
      <div className={t.page}>
        <Head title="Session" back={back} />
        <section className={t.glass}>
          <Empty title="This session didn't open" line={got.state === "error" ? got.error : ""}>
            <button type="button" className={t.soft} onClick={again}>
              Try again
            </button>
          </Empty>
        </section>
      </div>
    );

  const coveredQs = queue.filter((x) => seen.has(x.id));
  const step = (to: number) => () => {
    setAt(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={`${t.page} ${t.session}`}>
      <Head
        title={note ? "Status" : real ? "Session" : "Misses"}
        back={note ? { label: "Session", go: () => setNote(false) } : back}
      >
        {note ? null : real ? (
          <>
            <StartZoom bookingId={bookingId} />
            <button type="button" className={t.soft} onClick={() => setNote(true)}>
              End session
            </button>
          </>
        ) : (
          <button type="button" className={t.soft} onClick={back.go}>
            Done
          </button>
        )}
      </Head>
      {note && real ? (
        <StatusPage
          bookingId={bookingId}
          reviewed={coveredQs.length}
          onDone={() => onGo({ student: clerkId })}
        />
      ) : (
        <>
          {real && <PlanChips clerkId={clerkId} view={view} />}
          {queue.length === 0 ? (
            <section className={t.glass}>
              <Empty
                title="Nothing missed since last time"
                line={`${view.first}'s missed questions line up here, flagged ones first.`}
              />
            </section>
          ) : (
            <>
              <nav className={`${t.glass} ${t.queue}`} aria-label="Questions">
                {queue.map((x, i) => (
                  <button
                    key={x.id}
                    type="button"
                    aria-current={i === at}
                    aria-label={`Question ${i + 1}, ${x.found.skill.name}${seen.has(x.id) ? ", covered" : ""}`}
                    data-covered={(seen.has(x.id) && i !== at) || undefined}
                    onClick={step(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </nav>
              <div className={`${lib.library} ${mlog.mistakes} ${t.sessionWrap}`}>
                <div className={`figure-glass ${lib.glass} ${mlog.reading}`}>
                  <div key={q.id} className={mlog.sheet}>
                    <QuestionView
                      student={view.student}
                      q={{ ...q, number: at + 1 }}
                      marked={{ bookmarked: false, flagged: false }}
                      flags={false}
                      named={false}
                      ways={{}}
                      onMark={() => undefined}
                      onStep={{
                        before: at > 0 ? step(at - 1) : undefined,
                        after: at < queue.length - 1 ? step(at + 1) : undefined,
                      }}
                      onSkill={() => undefined}
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
