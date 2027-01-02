"use client";

// One class on one page: when it meets, who came, its middle score and its week across the top; what
// to teach next (the skills the most of it still misses, with who) and its homework at the left; its
// students and its classes held at the right. Attendance is one sheet with everyone down as here
// (AttendSheet.tsx); the guarantee counts it, so a student near the limit shows as slipping.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { Meter, Pill, glass } from "@/components/portal-kit/kit";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { ClassView } from "@/lib/tutor-portal/class";
import { names } from "@/lib/tutor-portal/names";
import { SLIP_WORDS } from "@/lib/tutor-portal/rules";
import Assign from "./Assign";
import { AttendSheet } from "./AttendSheet";
import { Chev, Empty, Head } from "./Bits";
import { markDone } from "./doneToday";
import { actionClassView } from "./actions";
import type { Go } from "./go";
import { land } from "./keptFocus";
import { Blank, TeachList } from "./TeachList";
import { useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { useStillHeld } from "./useStillHeld";
import { DOOR_MS, Face, clock, dayIn, dayWord, useTutor } from "./tutorData";
import { usePlan } from "./usePlan";
import { useAssignOpen } from "./useAssignOpen";
import s from "./student.module.css";
import c from "./class.module.css";
import t from "./tutor.module.css";

const ID_OF = new Map(SKILLS72.map((k) => [k.name, k.id]));
type Held = ClassView["sessions"][number];
/** How many classes held are listed; the rest open with "Show all". */
const SHOW = 4;

const here = (x: Held) => Object.values(x.marks).filter(Boolean).length;
const marked = (x: Held) => x.held || Object.keys(x.marks).length > 0;
/** It was held, and nobody was in it. */
const empty = (x: Held) => x.held && Object.keys(x.marks).length === 0;
/** Who missed it: by name while they are in the class, and how many more have left it since. */
const whoMissed = (x: Held, members: ClassView["members"]) => {
  const out = members.filter((m) => x.marks[m.id] === false).map((m) => m.first);
  const left = Object.values(x.marks).filter((here) => !here).length - out.length;
  if (out.length + left === 0) return "Everyone came";
  return `${names([...out, ...(left ? [`${left} who left`] : [])])} missed it`;
};

/** "Take today's", "Take yesterday's", "Take Dec 16". */
const takeWord = (iso: string, now: number) => {
  const day = dayIn(iso, now);
  return `Take ${day === "today" || day === "yesterday" ? `${day}'s` : day}`;
};

/** One class's page is not the next one's: what is open in it is theirs. */
export default function ClassPage(props: { cohortId: string; onGo: Go }) {
  return <One key={props.cohortId} {...props} />;
}

function One({ cohortId, onGo }: { cohortId: string; onGo: Go }) {
  const { classes } = useTutor();
  const [view, setView] = useState<ClassView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    actionClassView({ cohortId })
      .then((r) => (r.ok ? setView(r.value) : setError(r.error)))
      .catch(() => setError("This page didn't load. Check the connection and try again."));
  }, [cohortId]);
  useEffect(load, [load]);
  const assigning = useAssignOpen<string[]>(`class ${cohortId}`, []);
  const back = { label: "Students", go: () => onGo({ page: "students" }) };
  const name = view?.name ?? classes?.find((x) => x.id === cohortId)?.name ?? "Class";

  if (error)
    return (
      <div className={t.page}>
        <Head title={name} back={back} />
        <section className={`${glass} ${s.panel}`}>
          <Empty title="This class didn't open" line={error}>
            <button
              type="button"
              className={kit.go}
              onClick={() => {
                setError(null);
                load();
              }}
            >
              Try again
            </button>
          </Empty>
        </section>
      </div>
    );
  if (!view)
    return (
      <div className={t.page}>
        <Head title={name} back={back} />
        <div className={`${glass} ${s.facts}`} aria-hidden="true" />
        <Blank />
      </div>
    );
  return <Class view={view} load={load} assigning={assigning} back={back} onGo={onGo} />;
}

function Class({
  view,
  load,
  assigning,
  back,
  onGo,
}: {
  view: ClassView;
  load: () => void;
  assigning: ReturnType<typeof useAssignOpen<string[]>>;
  back: { label: string; go: () => void };
  onGo: Go;
}) {
  const { readOnly } = useTutor();
  const [attend, setAttend] = useState<Held | null>(null);
  const [all, setAll] = useState(false);
  const now = useClock();
  const stillHeld = useStillHeld(
    useMemo(
      () =>
        view.sessions.map((x) => ({
          ...{ id: x.id, start: x.start, end: x.end, closed: x.closed, joinUrl: x.joinUrl },
          ...{ kind: "class" as const, cohortId: view.id, status: "scheduled", noteSent: false },
        })),
      [view]
    ),
    now
  );
  // "Show all" goes as it is pressed: on to the first class it brought
  const classesHeld = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (all) land(classesHeld.current?.children[SHOW]?.querySelector("button"));
  }, [all]);
  const [plan, save, saveError] = usePlan(view.plan, { cohortId: view.id });

  // Assign is a page of its own, over the class: the whole class first, then any student in it
  if (assigning.asked !== null)
    return (
      <Assign
        title="Assign"
        back={{ label: view.name, go: assigning.close }}
        detail={assigning.detail}
        source={{ cohortId: view.id }}
        start="all"
        picked={assigning.asked}
        onChanged={load}
      />
    );

  const size = view.members.length;
  const held = view.sessions.filter((x) => Date.parse(x.start) <= now).reverse();
  const last = held[0];
  const next = view.sessions.find((x) => Date.parse(x.end) > now);
  /** The one being taught now, which is neither the next nor the last. */
  const on = next && Date.parse(next.start) <= now ? next : null;
  const before = on ? held.find((x) => x !== on) : last;
  const door = !!next && Date.parse(next.start) - now < DOOR_MS;
  /** The next one from ten minutes before it, else one still going past its end. */
  const room = (door ? next : stillHeld.at(-1))?.joinUrl;
  const toMark = !!last && !marked(last);
  const planned = plan.map((p) => ID_OF.get(p.skill)).filter((x): x is string => !!x);
  const practiced = view.members.filter((m) => m.week > 0).length;

  return (
    <div className={t.page}>
      <Head title={view.name} back={back}>
        {room && (
          <a
            className={toMark ? `${kit.quiet} ${t.onSky}` : kit.go}
            href={room}
            target="_blank"
            rel="noreferrer"
          >
            Start on Zoom
          </a>
        )}
      </Head>

      <section className={`${glass} ${s.facts}`} aria-label={`${view.name} at a glance`}>
        <div className={s.fact}>
          <h2>{on ? "This class" : "Next class"}</h2>
          <b className={s.big}>{on ? "Now" : next ? dayWord(next.start, now) : "None set"}</b>
          <p>
            {on
              ? `until ${clock(on.end)}`
              : next
                ? `${clock(next.start)} to ${clock(next.end)}`
                : "An admin sets the dates."}
          </p>
        </div>
        <div className={s.fact}>
          <h2>Last class</h2>
          {!before ? (
            <>
              <b className={s.big}>None yet</b>
              <p>{on ? "This is the first." : "Attendance opens when it begins."}</p>
            </>
          ) : !marked(before) ? (
            <>
              <b className={s.big}>{dayWord(before.start, now)}</b>
              <p>Nobody is marked yet</p>
            </>
          ) : empty(before) ? (
            <>
              <b className={s.big}>{dayWord(before.start, now)}</b>
              <p>Nobody was in it</p>
            </>
          ) : (
            <>
              <b className={s.big}>
                {here(before)} of {Object.keys(before.marks).length}
              </b>
              <p>here {dayIn(before.start, now)}</p>
            </>
          )}
        </div>
        <div className={s.fact}>
          <h2>Middle score</h2>
          <b className={s.big}>{view.spread ? view.spread.mid : "None yet"}</b>
          <p>
            {view.spread
              ? view.spread.low === view.spread.high
                ? "From one exam"
                : `${view.spread.low} to ${view.spread.high}`
              : "It shows after their first exam."}
          </p>
        </div>
        <div className={s.fact}>
          <h2>This week</h2>
          <b className={s.big}>
            {practiced} of {size}
          </b>
          <p>practiced</p>
        </div>
      </section>

      <div className={s.columns}>
        <div>
          <TeachList
            title="Next lesson"
            items={view.teach.map((x) => ({
              name: x.name,
              section: x.section,
              says: names(x.who),
              end: `${x.who.length} of ${size} miss it`,
            }))}
            plan={plan}
            save={save}
            readOnly={readOnly}
            error={saveError}
            empty={{
              title: "Nothing to teach from yet",
              line: "What the class misses in practice shows here, the most students first.",
            }}
          >
            {!readOnly && planned.length > 0 && size > 0 && (
              <button
                type="button"
                className={toMark || door ? kit.quiet : kit.go}
                onClick={() => assigning.open(planned)}
              >
                Set as homework
              </button>
            )}
          </TeachList>
          <section className={`${glass} ${s.panel}`} aria-labelledby="chw">
            <header>
              <h2 id="chw">Homework</h2>
              {!readOnly && size > 0 && (
                <button type="button" className={kit.quiet} onClick={() => assigning.open([])}>
                  Assign
                </button>
              )}
            </header>
            {view.work.length === 0 ? (
              <Empty
                title="None set"
                line="What you set for the class shows here, with who did it."
              />
            ) : (
              <ul className={s.work}>
                {view.work.map((w) => (
                  <li key={`${w.title} ${w.dueOn}`}>
                    <span>
                      <b>{w.title}</b>
                      <small>
                        {w.dueOn ? `Due ${dayIn(`${w.dueOn}T12:00:00`, now)}` : "No due date"}
                      </small>
                    </span>
                    <div className={c.did}>
                      <Meter value={w.done / w.of} label={`${w.done} of ${w.of} did it`} />
                      <b>
                        {w.done} of {w.of}
                      </b>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div>
          <section className={`${glass} ${s.panel}`} aria-labelledby="held">
            <header>
              <h2 id="held">Attendance</h2>
              {toMark && !readOnly && (
                <button type="button" className={kit.go} onClick={() => setAttend(last)}>
                  {takeWord(last.start, now)}
                </button>
              )}
            </header>
            {held.length === 0 ? (
              <Empty
                title="No classes held yet"
                line={
                  next
                    ? `The first is ${dayIn(next.start, now)} at ${clock(next.start)}.`
                    : "Each class you teach shows here."
                }
              />
            ) : (
              <ul ref={classesHeld} className={c.held}>
                {(all ? held : held.slice(0, SHOW)).map((x) => {
                  return (
                    <li key={x.id}>
                      <button
                        type="button"
                        onClick={() => setAttend(x)}
                        aria-label={`${dayWord(x.start, now)}: ${marked(x) ? `${here(x)} here. Change` : "take attendance"}`}
                      >
                        <span>
                          <b>{dayWord(x.start, now)}</b>
                          <small>
                            {!marked(x)
                              ? "Not taken"
                              : empty(x)
                                ? "Nobody was in it"
                                : whoMissed(x, view.members)}
                          </small>
                        </span>
                        <Chev />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {!all && held.length > SHOW && (
              <button type="button" className={s.more} onClick={() => setAll(true)}>
                Show all {held.length}
              </button>
            )}
          </section>
          <section className={`${glass} ${s.panel}`} aria-labelledby="who">
            <header>
              <h2 id="who">Students</h2>
            </header>
            {size === 0 ? (
              <Empty title="Nobody in this class yet" line="Students appear here as they join." />
            ) : (
              <ul className={c.members}>
                {view.members.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => onGo({ student: m.clerkId })}>
                      <Face name={m.name} />
                      <span>
                        <b>{m.name}</b>
                        <small>
                          {m.needs
                            ? `${m.needs.name}. ${m.needs.says}.`
                            : m.week > 0
                              ? `${m.week} answered this week`
                              : "No practice this week"}
                        </small>
                      </span>
                      {m.slip && <Pill tone="warn">{SLIP_WORDS[m.slip]}</Pill>}
                      <Chev />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <AttendSheet
        of={attend && { id: attend.id, start: attend.start, who: view.name }}
        readOnly={readOnly}
        onClose={() => setAttend(null)}
        onSaved={() => {
          if (attend && !marked(attend)) markDone({ id: `attend ${attend.id}`, kind: "attend" });
          load();
        }}
      />
    </div>
  );
}
