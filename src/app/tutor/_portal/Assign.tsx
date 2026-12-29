"use client";

// Assign (founder, 2026-12-19): "either assign to the whole class or see my students in the list,
// pick the student in the list, be able to see the weaknesses and whatnot, and assign according to
// that." Who on the left; on the right their numbers, what is assigned now, their weak spots to
// tick, the exam (any of the twenty) and the due date. Nothing comes ticked unless the tutor arrived
// from a plan with skills in hand. Assigning ends on the stamp and confetti (AssignParts.tsx).
import { useCallback, useEffect, useMemo, useState } from "react";
import { SKILLS72 } from "@/lib/skills/ids72";
import { examName } from "@/lib/exams/placement";
import type { AssignSkill, AssignView } from "@/lib/tutor-portal/assign-view";
import { names } from "@/lib/tutor-portal/findings";
import { Empty, Head, Seg } from "./Bits";
import { ExamPicker, Initials, LevelPill, Stamped, Tick } from "./AssignParts";
import { actionAssign, actionAssignClass, actionAssignView } from "./actions";
import { PLAN_OFF, planOff } from "./PlanOff";
import { clock, dateLong, dayIn, useTutor } from "./tutorData";
import { useFindings } from "./useFindings";
import a from "./assign.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import t from "./tutor.module.css";

const MAX = 3;
/** Skills listed before any search. */
const SHOW = 8;
/** Found by its name or its domain's. */
const named = (s: (typeof SKILLS72)[number], q: string) =>
  s.name.toLowerCase().includes(q) || s.domain.toLowerCase().includes(q);
type When = "next" | "three" | "week";
const ALL = "all";
const SECTION = new Map(SKILLS72.map((s) => [s.id, s.section as string]));

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const inDays = (n: number) => isoDay(new Date(Date.now() + n * 86_400_000));

/** "Tuesday, December 22, 7:00 PM": the day and the hour, as the tutor's own clock reads them. */
export const whenLong = (iso: string) => `${dateLong(iso)}, ${clock(iso)}`;

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export default function Assign({
  title,
  back,
  source,
  start,
  picked = [],
  onChanged,
  demo,
}: {
  title: string;
  /** Absent when it is a page of its own (Homework). */
  back?: { label: string; go: () => void };
  source: { cohortId: string } | { clerkIds: string[] };
  /** Who is chosen on arrival: a student's users.id, or "all" for the whole class. */
  start: string;
  /** Skills in hand on arrival (from "Next lesson"). */
  picked?: string[];
  onChanged?: () => void;
  /** The first-visit tour (Tour.tsx): practice students held in the page and never saved. Nothing is
   *  read from or sent to the server; each step the tutor takes is reported. */
  demo?: {
    view: AssignView;
    nextAt: string;
    onStep: (step: "who" | "tick" | "sent") => void;
  };
}) {
  const tutor = useTutor();
  const cohortId = "cohortId" in source ? source.cohortId : null;
  // the list is asked for by value, so a new array with the same students does not read it again
  const key = cohortId ?? ("clerkIds" in source ? source.clerkIds.join(",") : "");
  const [view, setView] = useState<AssignView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [who, setWho] = useState(start);
  // on a phone the list and the detail are two steps
  const [detail, setDetail] = useState(start !== ALL);
  const [skills, setSkills] = useState<string[]>(picked.slice(0, MAX));
  const [examOn, setExamOn] = useState(false);
  const [exam, setExam] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [find, setFind] = useState("");
  const [when, setWhen] = useState<When | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<{ lines: string[] } | null>(null);

  const load = useCallback(() => {
    if (demo) return Promise.resolve(setView(demo.view));
    const ask = cohortId ? { cohortId } : { clerkIds: key.split(",").filter(Boolean) };
    return actionAssignView(ask)
      .then((r) => (r.ok ? setView(r.value) : setError(r.error)))
      .catch(() => setError("This page didn't load. Check the connection and try again."));
    // the tour's practice class is one object for the whole tour
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cohortId, key, demo?.view]);
  useEffect(() => {
    void load();
  }, [load]);

  // why the chosen student, or the class, misses what they miss (nothing on the tour's practice class)
  const chosen = view?.group && who === ALL ? null : view?.students.find((x) => x.id === who);
  const read = useFindings(
    chosen && !demo ? [chosen.clerkId] : [],
    view?.group && who === ALL && cohortId && !demo ? [cohortId] : []
  );

  const choose = (id: string) => {
    setWho(id);
    setDetail(true);
    setSkills([]);
    setExamOn(false);
    setExam(null);
    setFind("");
    setProblem(null);
    setSent(null);
    if (id !== ALL) demo?.onStep("who");
  };

  const now = useMemo(() => Date.parse(tutor.now), [tutor.now]);
  const nextClass = useMemo(
    () =>
      cohortId
        ? (tutor.sessions.find(
            (s) => s.kind === "class" && s.cohortId === cohortId && Date.parse(s.start) > now
          )?.start ?? null)
        : null,
    [tutor.sessions, cohortId, now]
  );

  if (error)
    return (
      <div className={t.page}>
        <Head title={title} back={back} />
        <section className={t.glass}>
          <Empty title="This page didn't open" line={planOff(tutor) ? `${PLAN_OFF}.` : error}>
            <button
              type="button"
              className={kit.quiet}
              onClick={() => {
                setError(null);
                void load();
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
        <Head title={title} back={back} />
        <div className={t.skeleton} style={{ height: 420 }} />
      </div>
    );
  if (view.students.length === 0)
    return (
      <div className={t.page}>
        <Head title={title} back={back} />
        <section className={t.glass}>
          <Empty title="No students yet" line="Students appear here once they join." />
        </section>
      </div>
    );

  const group = view.group;
  const whole = who === ALL && group !== null;
  const student = whole ? null : (chosen ?? view.students[0]);
  const weak: AssignSkill[] = whole ? group.weak : (student?.weak ?? []);
  const weakFrom = whole ? group.lastForm : (student?.weakFrom ?? null);
  const taken = whole ? group.taken : (student?.taken ?? []);
  const locked = whole ? [] : (student?.locked ?? []);
  const usual = whole ? group.next : (student?.next ?? null);
  const examForm = exam ?? usual;
  const nextAt = demo
    ? demo.nextAt
    : whole
      ? nextClass
      : (tutor.students.find((s) => s.id === student?.id)?.nextAt ?? nextClass);
  const nextName = cohortId || demo ? "Next class" : "Next session";
  const due = when ?? (nextAt ? "next" : "three");
  const dueOn =
    due === "next" && nextAt
      ? // due the day of the next class, never before tomorrow
        [isoDay(new Date(nextAt)), inDays(1)].sort().at(-1)!
      : due === "week"
        ? inDays(7)
        : inDays(3);

  // what their answers say is hard right now (src/lib/tutor-portal/findings.ts): why each one is
  // missed goes under its name, and those the exam did not show come after the ones it did
  const hard = whole
    ? (cohortId ? (read.classes[cohortId] ?? []) : []).map((f) => ({
        id: f.id,
        name: f.name,
        why: names(f.who),
      }))
    : (student ? (read.students[student.clerkId]?.teach ?? []) : []).map((f) => ({
        id: f.id,
        name: f.name,
        why: `${f.says}, ${f.missed} of ${f.of} missed`,
      }));
  const why = new Map(hard.map((f) => [f.id, f.why]));
  const also = hard
    .filter((f) => !weak.some((w) => w.id === f.id))
    .slice(0, Math.max(0, SHOW - weak.length));

  const q = find.trim().toLowerCase();
  const found = q
    ? SKILLS72.filter((s) => ![...weak, ...also].some((w) => w.id === s.id) && named(s, q)).slice(
        0,
        8
      )
    : [];

  // a skill found by name stays in view once ticked, after the search is cleared
  const extra = skills
    .filter((id) => ![...weak, ...also, ...found].some((x) => x.id === id))
    .map((id) => SKILLS72.find((s) => s.id === id))
    .filter((s) => !!s);

  const flip = (id: string) => {
    if (!skills.includes(id) && skills.length >= MAX) {
      setProblem(`${MAX} skills at most. Take one off to add this one.`);
      return;
    }
    setProblem(null);
    if (!skills.includes(id)) demo?.onStep("tick");
    setSkills((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const withExam = examOn && examForm !== null;
  const what = [
    withExam ? examName(examForm, true) : null,
    skills.length ? count(skills.length, "skill") : null,
  ].filter((x) => !!x);
  const whom = whole ? "the class" : (student?.first ?? "");

  const submit = async () => {
    setBusy(true);
    setProblem(null);
    const work = { skillIds: skills, examForm: withExam ? examForm : undefined, dueOn };
    const res = await (
      demo
        ? // the tour's practice students: nothing is sent
          Promise.resolve({ ok: true as const, value: what.length })
        : whole && cohortId
          ? actionAssignClass({ cohortId, ...work })
          : actionAssign({ studentClerkId: student?.clerkId ?? "", ...work })
    ).catch(() => ({ ok: false as const, error: "That didn't send. Check the connection." }));
    setBusy(false);
    if (!res.ok) return setProblem(res.error);
    demo?.onStep("sent");
    setSent({ lines: [`${what.join(" and ")} for ${whom}`, `Due ${dayIn(`${dueOn}T12:00:00`)}`] });
    setSkills([]);
    setExamOn(false);
    setExam(null);
    setFind("");
    void load();
    onChanged?.();
  };

  const skillRow = (
    s: { id: string; name: string; domain?: string; why?: string },
    end?: React.ReactNode
  ) => (
    <li key={s.id}>
      <button
        type="button"
        className={a.row}
        data-kind={SECTION.get(s.id) === "Math" ? "math" : "rw"}
        aria-pressed={skills.includes(s.id)}
        onClick={() => flip(s.id)}
      >
        <Tick on={skills.includes(s.id)} />
        <span>
          <b>{s.name}</b>
          <small>
            {s.why ?? why.get(s.id) ?? s.domain ?? SKILLS72.find((x) => x.id === s.id)?.domain}
          </small>
        </span>
        {end ? <span>{end}</span> : <span />}
      </button>
    </li>
  );

  return (
    <div className={t.page}>
      <Head title={title} back={back} />
      <div className={a.cols} data-detail={detail || undefined}>
        <section className={`${t.glass} ${a.whoCard}`} aria-labelledby="assign-who">
          <h2 id="assign-who">Who</h2>
          <ul className={a.who}>
            {group && (
              <li>
                <button
                  type="button"
                  className={a.person}
                  aria-current={whole}
                  onClick={() => choose(ALL)}
                >
                  <Initials name="All" all />
                  <span>
                    <b>Whole class</b>
                    <small>{count(view.students.length, "student")}</small>
                  </span>
                  <span />
                </button>
              </li>
            )}
            {view.students.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={a.person}
                  aria-current={!whole && student?.id === s.id}
                  onClick={() => choose(s.id)}
                >
                  <Initials name={s.name} />
                  <span>
                    <b>{s.name}</b>
                    <small>{s.weak[0] ? `Weakest: ${s.weak[0].name}` : "No weak spot yet"}</small>
                  </span>
                  <span>{s.last?.total ?? ""}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${t.glass} ${a.detail}`} aria-label={whole ? "Whole class" : whom}>
          <button
            type="button"
            className={`${kit.quiet} ${a.toList}`}
            onClick={() => setDetail(false)}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="M14.5 5.5L8 12l6.5 6.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Students
          </button>
          {sent ? (
            <Stamped title="Assigned" lines={sent.lines} onMore={() => setSent(null)} />
          ) : (
            <>
              <div className={a.name}>
                <Initials name={whole ? "All" : (student?.name ?? "")} all={whole} />
                <h2>{whole ? "Whole class" : student?.name}</h2>
              </div>

              <div className={a.facts}>
                {whole ? (
                  <>
                    <div className={a.fact}>
                      <b>{group.average ?? "None"}</b>
                      <span>
                        {group.lastForm !== null
                          ? `${examName(group.lastForm, true)} average`
                          : "Exams taken"}
                      </span>
                    </div>
                    <div className={a.fact}>
                      <b>
                        {group.lastForm !== null
                          ? `${group.finished} of ${view.students.length}`
                          : view.students.length}
                      </b>
                      <span>
                        {group.lastForm !== null
                          ? `finished ${examName(group.lastForm, true)}`
                          : "Students"}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className={a.fact}>
                      <b>{student?.last?.total ?? "None"}</b>
                      <span>
                        {student?.last
                          ? student.last.form !== null
                            ? examName(student.last.form, true)
                            : "Latest exam"
                          : "Exams taken"}
                      </span>
                    </div>
                    <div className={a.fact}>
                      <b>{student?.start ?? "None"}</b>
                      <span>Start score</span>
                    </div>
                  </>
                )}
                <div className={a.fact}>
                  <b>{nextAt ? whenLong(nextAt) : "Not scheduled"}</b>
                  <span>{nextName}</span>
                </div>
              </div>

              {!whole && student && student.open.length > 0 && (
                <div className={a.part}>
                  <h3>Assigned now</h3>
                  {student.open.map((h) => (
                    <p key={h.id} className={a.now}>
                      {h.title}
                      {h.dueOn && <span>Due {dayIn(`${h.dueOn}T12:00:00`)}</span>}
                    </p>
                  ))}
                </div>
              )}

              <div className={a.part}>
                <h3>
                  {weakFrom !== null ? `Weak spots from ${examName(weakFrom, true)}` : "Weak spots"}
                </h3>
                <ul className={a.who}>
                  {weak.map((s) =>
                    skillRow(s, s.students !== null ? count(s.students, "student") : undefined)
                  )}
                  {also.map((s) => skillRow(s))}
                  {extra.map((s) => skillRow(s!))}
                  {found.map((s) => skillRow(s))}
                </ul>
                <input
                  className={a.find}
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                  placeholder="Find any skill"
                  aria-label="Find any skill"
                />
                {q && !SKILLS72.some((s) => named(s, q)) && (
                  <p className={a.now} role="status">
                    No skill by that name.
                  </p>
                )}
              </div>

              <div className={a.part}>
                <h3>Exam</h3>
                {examForm === null ? (
                  <p className={a.now}>
                    {taken.length > 0 ? "Every exam is taken" : "No exams yet"}
                  </p>
                ) : (
                  <div className={a.examRow}>
                    <button
                      type="button"
                      className={a.row}
                      data-kind="exam"
                      aria-pressed={examOn}
                      onClick={() => setExamOn((on) => !on)}
                    >
                      <Tick on={examOn} />
                      <span>
                        <b>
                          {examName(examForm, true)} <LevelPill form={examForm} />
                        </b>
                      </span>
                      <span />
                    </button>
                    <button type="button" className={kit.quiet} onClick={() => setPicking(true)}>
                      Change
                    </button>
                  </div>
                )}
              </div>

              <Seg
                label="Due"
                options={[
                  ...(nextAt ? [{ id: "next" as const, name: nextName }] : []),
                  { id: "three" as const, name: "In 3 days" },
                  { id: "week" as const, name: "In a week" },
                ]}
                value={due}
                onChange={setWhen}
              />

              {problem && (
                <p className={t.error} role="alert">
                  {problem}
                </p>
              )}
              <button
                type="button"
                className={`${kit.go} ${a.send}`}
                disabled={busy || what.length === 0}
                onClick={submit}
              >
                {what.length === 0
                  ? "Assign"
                  : busy
                    ? "Assigning"
                    : `Assign ${what.join(" and ")} to ${whom}`}
              </button>
            </>
          )}
        </section>
      </div>

      <ExamPicker
        open={picking}
        forms={view.forms}
        taken={taken}
        locked={locked}
        value={examForm}
        onPick={(form) => {
          setExam(form);
          setExamOn(true);
        }}
        onClose={() => setPicking(false)}
      />
    </div>
  );
}
