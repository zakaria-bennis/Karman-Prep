"use client";

// Assign (founder, 2026-12-19): "either assign to the whole class or see my students in the list,
// pick the student in the list, be able to see the weaknesses and whatnot, and assign according to
// that." Who on the left (AssignWho.tsx); on the right their numbers, what is assigned now, their weak
// spots to tick, the exam (any of the twenty) and the due date. A tutor's own students can be ticked
// together (founder, 2026-12-29): the same homework is sent once. Nothing comes ticked unless the tutor arrived
// from a plan with skills in hand. Assigning ends on the stamp and confetti (AssignParts.tsx).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SKILLS72 } from "@/lib/skills/ids72";
import { examName } from "@/lib/exams/placement";
import { dayAhead, keyOf } from "@/lib/dates/calendar-days";
import type { AssignSkill, AssignStudent, AssignView } from "@/lib/tutor-portal/assign-view";
import { names } from "@/lib/tutor-portal/names";
import { awayWords } from "@/lib/tutor-portal/rules";
import { leftLines, shares, type Given, type Got } from "@/lib/tutor-portal/give-words";
import { Empty, Head, Seg } from "./Bits";
import { ExamPicker, Facts, Initials, classFacts, LevelPill, Stamped, Tick } from "./AssignParts";
import { countFor } from "@/lib/play/mistake-homework";
import {
  AssignMistakes,
  mistakesToSend,
  NO_MISTAKES,
  useMistakeCounts,
  type MistakeChoice,
} from "./AssignMistakes";
import { AssignWho, count, type Off } from "./AssignWho";
import { useComeTo } from "./keptFocus";
import { actionAssign, actionAssignClass, actionAssignMany, actionAssignView } from "./actions";
import { PLAN_OFF, planOff } from "./PlanOff";
import { clock, dateLong, dayIn, useTutor } from "./tutorData";
import { FINDINGS_MAX, useFindings } from "./useFindings";
import type { Detail, Draft } from "./useAssignOpen";
import a from "./assign.module.css";
import kit from "@/components/portal-kit/kit.module.css";
import t from "./tutor.module.css";

const MAX = 3;
/** Skills listed before any search. */
const SHOW = 8;
/** Found by its name or its domain's. */
const named = (s: (typeof SKILLS72)[number], q: string) =>
  s.name.toLowerCase().includes(q) || s.domain.toLowerCase().includes(q);
const ALL = "all";
const SECTION = new Map(SKILLS72.map((s) => [s.id, s.section as string]));

/** "Tuesday, December 22, 7:00 PM": the day and the hour, as the tutor's own clock reads them. */
export const whenLong = (iso: string) => `${dateLong(iso)}, ${clock(iso)}`;

/** Names one press of Assign, so a press that arrives twice is given once. A browser without it goes without. */
const newSend = () => globalThis.crypto?.randomUUID?.();

export default function Assign({
  title,
  back,
  source,
  off,
  start,
  picked = [],
  onChanged,
  demo,
  detail: kept,
}: {
  title: string;
  /** Absent when it is a page of its own (Homework). */
  back?: { label: string; go: () => void };
  source: { cohortId: string } | { clerkIds: string[] };
  /** The tutor's others, who are set nothing now. */
  off?: Off[];
  /** Who is chosen on arrival: a student's users.id, or "all" for the whole class. Nobody when it is left out,
   *  so work never goes to someone the tutor did not pick (Homework). */
  start?: string;
  /** Skills in hand on arrival (from "Next lesson"). */
  picked?: string[];
  onChanged?: () => void;
  /** The first-visit tour (Tour.tsx): practice students held in the page and never saved. Nothing is
   *  read from or sent to the server; each step the tutor takes is reported. */
  demo?: {
    view: AssignView;
    nextAt: string;
    /** "off": nothing is ticked any more. */
    onStep: (step: "who" | "tick" | "off" | "sent") => void;
  };
  /** Kept by the page it opens on, where the browser's Back steps through it (useAssignOpen.ts). */
  detail?: Detail;
}) {
  const tutor = useTutor();
  const cohortId = "cohortId" in source ? source.cohortId : null;
  // the list is asked for by value, so a new array with the same students does not read it again
  const key = cohortId ?? ("clerkIds" in source ? source.clerkIds.join(",") : "");
  const [view, setView] = useState<AssignView | null>(null);
  const [error, setError] = useState<string | null>(null);
  // "all" is a whole class; otherwise the students ticked
  const left = kept?.draft;
  const [who, setWho] = useState<string[]>(left?.who ?? (start ? [start] : []));
  // on a phone the list and the detail are two steps
  const [own, setOwn] = useState(!!start && start !== ALL);
  const { on: detail, set: setDetail } = kept ?? { on: own, set: setOwn };
  const [picks, setSkills] = useState<string[]>(left?.skills ?? picked.slice(0, MAX));
  const [examOn, setExamOn] = useState(left?.examOn ?? false);
  const [exam, setExam] = useState<number | null>(left?.exam ?? null);
  const [mistakes, setMistakes] = useState<MistakeChoice>(left?.mistakes ?? NO_MISTAKES);
  const [picking, setPicking] = useState(false);
  const [find, setFind] = useState("");
  const [when, setWhen] = useState<Draft["when"]>(left?.when ?? null);
  const keep = kept?.keep;
  useEffect(
    () => keep?.({ who, skills: picks, examOn, exam, mistakes, when }),
    [keep, who, picks, examOn, exam, mistakes, when]
  );
  const [busy, setBusy] = useState(false);
  /** `at`: the skill whose press it answers, which it is said under. The button is far below. */
  const [problem, setSaid] = useState<{ says: string; at?: string } | null>(null);
  const setProblem = (says: string | null, at?: string) => setSaid(says ? { says, at } : null);
  const [sent, setSent] = useState<{ lines: string[] } | null>(null);
  const send = useRef<string | undefined>(undefined);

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

  // the student it was opened for leads the list, so their tick is in view
  const students = [...(view?.students ?? [])].sort(
    (x, y) => Number(y.id === start) - Number(x.id === start)
  );
  const whole = !!view?.group && who.includes(ALL);
  // whoever is still on the list; an only student is the one meant
  const listed = students.filter((x) => who.includes(x.id));
  const only = !listed.length && !!who.length && students.length === 1;
  const chosen = whole ? [] : only ? students : listed;
  const student = chosen.length === 1 ? chosen[0] : null;
  const many = chosen.length > 1;

  // why the chosen student, or the class, misses what they miss (nothing on the tour's practice class)
  const read = useFindings(
    student && !demo ? [student.clerkId] : [],
    whole && cohortId && !demo ? [cohortId] : []
  );
  // a student with no weak spot from an exam or practice may still have skills to work on: the list says
  // which, as the detail does, and never "none" of answers it has not read
  const unsure = useFindings(
    demo
      ? []
      : (view?.students ?? [])
          .filter((x) => x.weak.length === 0)
          .slice(0, FINDINGS_MAX)
          .map((x) => x.clerkId),
    []
  );

  // one student's are counted as they are opened, so a set is not offered to someone with none; many students' take
  // long, and wait for the tick
  const missed = useMistakeCounts(
    student ? { clerkIds: [student.clerkId] } : source,
    mistakes.on || (!!student && !demo)
  );
  const people = whole ? students : chosen;
  const mistakeTarget = mistakesToSend(mistakes, missed.counts, people);

  /** Everyone chosen has this skill to do already: it is not ticked again. */
  const has = (id: string) =>
    people.length > 0 && people.every((x) => x.open.some((h) => h.skillId === id));
  const skills = picks.filter((id) => !has(id));

  // their homework is beside the top of the list, which may be far up by now
  const form = useRef<HTMLElement>(null);
  const comeTo = useComeTo(form);
  const toForm = () => {
    setDetail(true);
    comeTo();
  };

  /** The whole class, or this student alone: for someone new the choices start over. */
  const choose = (id: string) => {
    toForm();
    // chosen already, as on a phone that opens on the list: what was brought here or ticked stays
    if (!sent && who.length === 1 && who[0] === id) return;
    setWho([id]);
    setSkills([]);
    setExamOn(false);
    setExam(null);
    setMistakes(NO_MISTAKES);
    setFind("");
    setProblem(null);
    setSent(null);
    demo?.onStep(id === ALL ? "off" : "who");
  };

  const now = useMemo(() => Date.parse(tutor.now), [tutor.now]);
  /** "Away until Jan 7", or null for one who is here. */
  const away = (id: string) => {
    const until = tutor.students.find((x) => x.id === id)?.away;
    return until ? awayWords(until) : null;
  };
  const known = student ? tutor.students.find((x) => x.id === student.id) : undefined;
  /** The class whose next session counts: the one opened, or the chosen student's own. */
  const theirs = cohortId ?? known?.cohortId ?? null;
  const nextClass = useMemo(
    () =>
      theirs
        ? (tutor.sessions.find(
            (s) => s.kind === "class" && s.cohortId === theirs && Date.parse(s.start) > now
          )?.start ?? null)
        : null,
    [tutor.sessions, theirs, now]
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
  const weak: AssignSkill[] = whole ? group!.weak : (student?.weak ?? []);
  const weakFrom = whole ? group!.lastForm : (student?.weakFrom ?? null);
  const taken = whole
    ? group!.taken
    : view.forms.filter((form) => chosen.length && chosen.every((x) => x.taken.includes(form)));
  const locked = whole
    ? []
    : view.forms.filter((form) => chosen.length && chosen.every((x) => x.locked.includes(form)));
  // for several: the first exam all of them can take, or else one of them can
  const usual = many
    ? (view.forms.find((f) => chosen.every((x) => !x.taken.includes(f) && !x.locked.includes(f))) ??
      view.forms.find((f) => chosen.some((x) => !x.taken.includes(f) && !x.locked.includes(f))) ??
      null)
    : ((whole ? group : student)?.next ?? null);
  const examForm = exam ?? usual;
  const nextAt = demo
    ? demo.nextAt
    : whole
      ? nextClass
      : student
        ? (known?.nextAt ?? nextClass)
        : null;
  const nextName =
    cohortId || demo?.view.group || (nextAt && nextAt === nextClass)
      ? "Next class"
      : "Next session";
  // homework is never due the day it is given (lib/tutor-portal/tasks.ts): with the class today, that is tomorrow
  const nextDue = nextAt && [keyOf(new Date(nextAt)), dayAhead(1)].sort().at(-1)!;
  const nextWord = nextAt && keyOf(new Date(nextAt)) !== nextDue ? "Tomorrow" : nextName;
  const due = when === "next" && !nextAt ? "three" : (when ?? (nextAt ? "next" : "three"));
  const dueOn = due === "next" && nextDue ? nextDue : due === "week" ? dayAhead(7) : dayAhead(3);

  // what their answers say is hard right now (src/lib/tutor-portal/findings.ts): why each one is
  // missed goes under its name, and those the exam did not show come after the ones it did
  const hard = whole
    ? (cohortId ? (read.classes[cohortId] ?? []) : []).map((f) => ({
        id: f.id,
        name: f.name,
        why: names(f.who),
        end: count(f.who.length, "student"),
      }))
    : (student ? (read.students[student.clerkId]?.teach ?? []) : []).map((f) => ({
        id: f.id,
        name: f.name,
        why: `${f.says}, ${f.missed} of ${f.of} missed`,
        end: undefined,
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
  const extra = picks
    .filter((id) => ![...weak, ...also, ...found].some((x) => x.id === id))
    .map((id) => SKILLS72.find((s) => s.id === id))
    .filter((s) => !!s);

  const flip = (id: string) => {
    if (has(id))
      return setProblem(`${student ? student.first : "Everyone chosen"} already has this.`, id);
    if (!skills.includes(id) && skills.length >= MAX) {
      setProblem(`${MAX} skills at most. Take one off to add this one.`, id);
      return;
    }
    setProblem(null);
    if (!skills.includes(id)) demo?.onStep("tick");
    else if (skills.length === 1) demo?.onStep("off");
    setSkills(skills.includes(id) ? skills.filter((x) => x !== id) : [...skills, id]);
  };

  const withExam = examOn && examForm !== null;
  const work = {
    skillIds: skills,
    examForm: withExam ? examForm : undefined,
    mistakes: mistakeTarget,
  };
  /** Why the button waits, when it is a mistake set there are no mistakes for. */
  const stuck =
    !mistakes.on || mistakeTarget || !missed.counts
      ? null
      : mistakes.one && !mistakes.skill && people.some((x) => missed.counts?.[x.clerkId]?.all)
        ? "Pick a skill for the mistake set."
        : withExam || skills.length
          ? "Take off the mistake set to assign the rest."
          : "Take off the mistake set and pick something else.";
  const nothing = !withExam && !mistakeTarget && !skills.length;
  const ids = (list: readonly AssignStudent[]) => list.map((x) => x.clerkId);
  /** Everyone who can take a piece; the server answers for the rest, or for everyone when nobody can. */
  const able = (can: (x: AssignStudent) => boolean) => {
    const some = people.filter(can);
    return ids(some.length ? some : people);
  };
  const toGet: Got = {
    ...Object.fromEntries(skills.map((id) => [id, ids(people)])),
    ...(withExam && {
      exam: able((x) => !x.taken.includes(examForm) && (whole || !x.locked.includes(examForm))),
    }),
    ...(mistakeTarget && {
      mistakes: able((x) => {
        const n = missed.counts?.[x.clerkId];
        return !!n && countFor(n, mistakeTarget) > 0;
      }),
    }),
  };
  const whom = whole
    ? "the class"
    : many
      ? count(chosen.length, "student")
      : (student?.first ?? "");
  /** These students in a few words: the class when it is all of it, one by name. */
  const whomOf = (to: readonly string[]) =>
    whole && to.length >= students.length
      ? "the class"
      : to.length === 1
        ? (students.find((x) => x.clerkId === to[0])?.first ?? "1 student")
        : count(to.length, "student");
  const label = `Assign ${names(
    shares(work, toGet).map((x) => `${x.what} to ${whomOf(x.to)}`),
    5
  )}`;

  /** Ticks more students, or takes some off. The work chosen so far stays. */
  const pick = (ids: string[]) => {
    if (examOn && exam === null) setExam(examForm);
    setWho(ids);
    setProblem(null);
    setSent(null);
  };

  const submit = async () => {
    setBusy(true);
    setProblem(null);
    send.current ??= newSend();
    const asked = { ...work, dueOn, send: send.current };
    const res: { ok: true; value: number | Given; had?: string[] } | { ok: false; error: string } =
      await (
        demo
          ? // the tour's practice students: nothing is sent
            Promise.resolve({ ok: true as const, value: 1 })
          : whole && cohortId
            ? actionAssignClass({ cohortId, ...asked })
            : many
              ? actionAssignMany({ studentClerkIds: ids(chosen), ...asked })
              : actionAssign({ studentClerkId: student?.clerkId ?? "", ...asked })
      ).catch(() => ({ ok: false as const, error: "That didn't send. Check the connection." }));
    setBusy(false);
    if (!res.ok) return setProblem(res.error);
    // one student's answer is a number, none when they have it already, and which pieces they had
    const had = ("had" in res && res.had) || [];
    const { given, got, left }: Given =
      typeof res.value !== "number"
        ? res.value
        : res.value || !student
          ? {
              given: 1,
              got: Object.fromEntries(
                Object.entries(toGet).filter(([piece]) => !had.includes(piece))
              ),
              left: had.map((piece) => ({ clerkId: student?.clerkId ?? "", why: "has", piece })),
            }
          : { given: 0, got: {}, left: [{ clerkId: student.clerkId, why: "has" }] };
    // by name; whoever is not on the page has no name to say
    const out = leftLines(
      left,
      (id) => students.find((x) => x.clerkId === id)?.name ?? "Someone",
      work
    );
    // the next press is a new one, whatever came of this
    send.current = undefined;
    if (given === 0) {
      void load();
      return setProblem(`${out.join(". ")}.`);
    }
    demo?.onStep("sent");
    setSent({
      lines: [
        ...shares(work, got).map(
          ({ what, to }) => `${what[0].toUpperCase()}${what.slice(1)} for ${whomOf(to)}`
        ),
        `Due ${dayIn(`${dueOn}T12:00:00`)}`,
        ...out,
      ],
    });
    setSkills([]);
    setExamOn(false);
    setExam(null);
    setMistakes(NO_MISTAKES);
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
        <span>{has(s.id) ? "Assigned" : end}</span>
      </button>
      {problem?.at === s.id && (
        <p className={t.error} role="alert">
          {problem.says}
        </p>
      )}
    </li>
  );

  return (
    <div className={t.page}>
      <Head title={title} back={back} />
      <div className={a.cols} data-detail={detail || undefined}>
        <AssignWho
          students={students}
          off={off}
          away={away}
          findings={demo ? undefined : { ...unsure.students, ...read.students }}
          group={!!group}
          whole={whole}
          picked={chosen.map((x) => x.id)}
          onOpen={choose}
          onWhole={() => choose(ALL)}
          onPick={pick}
          onNext={toForm}
        />

        <section
          ref={form}
          className={`${t.glass} ${a.detail}`}
          aria-label={whole ? "Whole class" : whom || "Homework"}
        >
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
          ) : !whole && chosen.length === 0 ? (
            <Empty title="Pick a student" line="Tick one or more to set their homework." />
          ) : (
            <>
              <div className={a.name}>
                {!many && <Initials name={whole ? "All" : (student?.name ?? "")} all={whole} />}
                <h2>{whole ? "Whole class" : (student?.name ?? whom)}</h2>
              </div>
              {student && away(student.id) && <p className={a.those}>{away(student.id)}</p>}
              {many && (
                <p className={a.those}>
                  {names(
                    chosen.map((x) => x.first),
                    SHOW
                  )}
                </p>
              )}

              {!many && (
                <Facts
                  of={[
                    ...(whole && group
                      ? classFacts(group, view.students.length)
                      : [
                          [
                            student?.last?.total ?? "None",
                            student?.last
                              ? student.last.form !== null
                                ? examName(student.last.form, true)
                                : "Latest exam"
                              : "Exams taken",
                          ] as const,
                          [student?.start ?? "None", "Start score"] as const,
                        ]),
                    [nextAt ? whenLong(nextAt) : "Not scheduled", nextName],
                  ]}
                />
              )}

              {student && student.open.length > 0 && (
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
                  {many
                    ? "Skills"
                    : weakFrom !== null
                      ? `Weak spots from ${examName(weakFrom, true)}`
                      : "Weak spots"}
                </h3>
                <ul className={a.who}>
                  {weak.map((s) =>
                    skillRow(s, s.students !== null ? count(s.students, "student") : undefined)
                  )}
                  {also.map((s) => skillRow(s, s.end))}
                  {extra.map((s) => skillRow(s!))}
                </ul>
                <input
                  className={a.find}
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                  placeholder="Find any skill"
                  aria-label="Find any skill"
                />
                {found.length > 0 && <ul className={a.who}>{found.map((s) => skillRow(s))}</ul>}
                {q && !SKILLS72.some((s) => named(s, q)) && (
                  <p className={a.now} role="status">
                    No skill by that name.
                  </p>
                )}
              </div>

              {/* the tour's practice class has no answers to count */}
              {!demo && (
                <AssignMistakes
                  people={people}
                  choice={mistakes}
                  onChoice={(next) => {
                    setProblem(null);
                    setMistakes(next);
                  }}
                  counts={missed.counts}
                  error={missed.error}
                  onAgain={missed.again}
                />
              )}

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
                  ...(nextAt ? [{ id: "next" as const, name: nextWord }] : []),
                  { id: "three" as const, name: "In 3 days" },
                  { id: "week" as const, name: "In a week" },
                ]}
                value={due}
                onChange={setWhen}
              />

              {stuck && <p role="status">{stuck}</p>}
              {problem && !problem.at && (
                <p className={t.error} role="alert">
                  {problem.says}
                </p>
              )}
              <button
                type="button"
                className={`${kit.go} ${a.send}`}
                disabled={busy || nothing || (mistakes.on && !mistakeTarget)}
                onClick={submit}
              >
                {nothing ? "Assign" : busy ? "Assigning" : label}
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
