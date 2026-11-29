"use client";

// Session mode: the student's missed questions, one at a time, in the Mistake Log's own question
// view (the one the student knows), large enough to share on screen. Each question looked at counts
// as covered, and its skill goes into the parent's note. "End session" opens that note.
//   ?student=<clerk id>&session=<booking id>   a Private session
//   ?student=<clerk id>&session=review          going through misses with no booking
import { useEffect, useMemo, useState } from "react";
import { QuestionView } from "@/app/dashboard/student/_portal/MistakeLogViews";
import { fromReal, type Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { buildSkills } from "@/app/dashboard/student/_portal/skills72";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import mlog from "@/app/dashboard/student/_portal/mistakeLog.module.css";
import { tick } from "@/app/dashboard/student/_portal/sound";
import { Empty, Head } from "./Bits";
import type { Go } from "./go";
import { NoteSheet } from "./NoteSheet";
import { useStudentView } from "./useStudentView";
import t from "./tutor.module.css";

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
  const covered = [...new Set(coveredQs.map((x) => x.found.skill.name))];
  const leftover = view.brief.focus.map((f) => f.skill).filter((s) => !covered.includes(s));
  const step = (to: number) => () => {
    tick();
    setAt(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className={`${t.page} ${t.session}`}>
      <Head title={real ? "Session" : "Misses"} back={back}>
        {real ? (
          <button type="button" className={t.go} onClick={() => setNote(true)}>
            End session
          </button>
        ) : (
          <button type="button" className={t.soft} onClick={back.go}>
            Done
          </button>
        )}
      </Head>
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
          <div className={`${lib.library} ${mlog.mistakes}`}>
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
      {real && (
        <NoteSheet
          open={note}
          bookingId={bookingId}
          first={view.first}
          covered={covered.length > 0 ? covered : view.brief.focus.map((f) => f.skill)}
          reviewed={coveredQs.length}
          homework={view.homework.filter((h) => h.state === "open").map((h) => h.title)}
          nextAt={view.next && view.next.id !== bookingId ? view.next.at : null}
          nextTime={leftover.join(", ")}
          onClose={() => setNote(false)}
          onSent={() => onGo({ student: clerkId })}
        />
      )}
    </div>
  );
}
