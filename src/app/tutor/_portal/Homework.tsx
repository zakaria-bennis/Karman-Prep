"use client";

// Homework (the founder's choice and words of 2026-12-30): how many students have none, and Assign all, which
// gives each their own. Under it every student's homework as Canvas lists it (HomeworkRows.tsx), and beside it two
// folders, what is incomplete and what came in late. It opens on the students with none; once they have theirs it
// shows everyone. One who is away, paused or finished is listed with what they still have, and is never called
// unassigned. What is chosen comes from the study plan and the last session (lib/tutor-portal/homework-offers.ts).
import { LoadingLogo } from "@/components/shared/LoadingLogo";
import { useRef, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { nameHas, plainName } from "@/lib/tutor-portal/find-name";
import { names } from "@/lib/tutor-portal/names";
import { ASSIGN_MAX } from "@/lib/tutor-portal/assign-view";
import { LIST_MAX } from "@/app/api/tutor/homework/most";
import { dueDays, type HomeworkItem } from "@/lib/tutor-portal/homework-list";
import { chunks } from "@/lib/tutor-portal/paged";
import { awayWords } from "@/lib/tutor-portal/rules";
import type { RosterStudent } from "@/lib/tutor-portal/types";
import Assign from "./Assign";
import { Empty, Head } from "./Bits";
import type { Go } from "./go";
import { actionGiveOffers } from "./homework-actions";
import { Folder, HomeworkSheet, Rows, type Line } from "./HomeworkRows";
import { toNewRows } from "./keptFocus";
import { PlanOff, planOff } from "./PlanOff";
import { useTutor } from "./tutorData";
import { useHomework, without } from "./useHomework";
import { useQuietRefresh } from "./useQuietRefresh";
import { useAssignOpen } from "./useAssignOpen";
import s from "./homework.module.css";
import t from "./tutor.module.css";

const Check = () => (
  <svg className={s.check} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 12.5l4 4 8-9" />
  </svg>
);
const Lens = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5L20.5 20.5" />
  </svg>
);

/** No homework is set for them now. */
const isOff = (x: RosterStudent) => x.homework === "off";
const whyOff = (x: RosterStudent) => (x.away ? awayWords(x.away) : "Paused or finished");

export default function Homework({ onGo }: { onGo: Go }) {
  const data = useTutor();
  const page = (title: string, line: string, press?: { label: string; go: () => void }) => (
    <div className={t.page}>
      <Head title="Homework" />
      <section className={t.glass}>
        <Empty title={title} line={line}>
          {press && (
            <button type="button" className={kit.go} onClick={press.go}>
              {press.label}
            </button>
          )}
        </Empty>
      </section>
    </div>
  );
  if (planOff(data))
    return (
      <div className={t.page}>
        <Head title="Homework" />
        <section className={t.glass}>
          <PlanOff onGo={onGo} />
        </section>
      </div>
    );
  if (data.students.length === 0)
    return data.kind === "affiliate"
      ? page("No students yet", "Once a student is on your code, their homework is here.", {
          label: "Share your code",
          go: () => onGo({ page: "code" }),
        })
      : page("No students yet", "Once you are matched with a student, their homework is here.");
  if (data.students.every((x) => isOff(x) && !x.homeworkOpen))
    return page("No homework to assign", "Your students are away, paused or finished.");
  return <Everyone students={data.students} onGo={onGo} />;
}

function Everyone({ students, onGo }: { students: RosterStudent[]; onGo: Go }) {
  const data = useTutor();
  const refresh = useQuietRefresh();
  const { list, failed, offers, read } = useHomework(
    students.map((x) => x.clerkId),
    students.filter(isOff).map((x) => x.clerkId)
  );
  const may = students.filter((x) => !isOff(x));
  const [now] = useState(() => Date.now());
  const [find, setFind] = useState("");
  const [everyone, setEveryone] = useState(false);
  /** Skills taken off what was chosen, before it is given: "<clerk id> <skill id>". */
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [sheet, setSheet] = useState<string | null>(null);
  /** The Assign screen, with this student ticked. */
  const assigning = useAssignOpen<{ start?: string }>("homework", {});
  const own = assigning.asked;
  const [busy, setBusy] = useState(false);
  const pressed = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Who was given theirs on this page, by Clerk id: they stay in sight, first, with what they have now. */
  const [given, setGiven] = useState<readonly string[]>([]);

  if (own)
    return (
      <Assign
        title="Write your own"
        back={{ label: "Homework", go: assigning.close }}
        detail={assigning.detail}
        source={{
          clerkIds: [...may]
            .sort((a, b) => Number(b.id === own.start) - Number(a.id === own.start))
            .map((x) => x.clerkId)
            .slice(0, ASSIGN_MAX),
        }}
        off={students
          .filter(isOff)
          .map((x) => ({ clerkId: x.clerkId, name: x.name, why: whyOff(x) }))}
        start={own.start}
        onChanged={() => {
          void read();
          refresh();
        }}
      />
    );

  /** Their next session: with them alone, or their class's. */
  const nextOf = (x: RosterStudent) =>
    x.nextAt ??
    data.sessions.find((y) => x.cohortId && y.cohortId === x.cohortId && Date.parse(y.start) > now)
      ?.start ??
    null;
  const lines: Line[] = students.flatMap((student): Line[] => {
    const h = list?.get(student.clerkId);
    if (!h) return [];
    if (isOff(student)) {
      const off = without(h, now) ? whyOff(student) : undefined;
      return [{ student, items: h.items, none: false, off }];
    }
    if (!without(h, now)) return [{ student, items: h.items, none: false }];
    const chosen = offers[student.clerkId];
    // the days are spread over all that was chosen: taking one off never moves another's
    const due = dueDays(chosen?.length ?? 0, nextOf(student), h.zone, now);
    const kept = (chosen ?? [])
      .map((x, i) => ({ ...x, dueOn: due[i] }))
      .filter((x) => !off.has(`${student.clerkId} ${x.id}`));
    const ready = kept.map(
      (x): HomeworkItem => ({
        id: x.id,
        title: x.name,
        dueOn: x.dueOn,
        state: "ready",
        score: null,
        progress: "",
        mine: kept.length > 1,
      })
    );
    return [
      {
        student,
        items: [...ready, ...h.items],
        none: true,
        wait: chosen === undefined ? "reading" : chosen === null ? "unread" : undefined,
      },
    ];
  });
  const none = lines.filter((l) => l.none);
  const have = lines.filter((l) => !l.none && !l.off).length;
  const ready = none.filter((l) => l.items.some((x) => x.state === "ready"));
  const reading = none.some((l) => l.wait === "reading");
  const unread = none.some((l) => l.wait === "unread");
  const justGiven = lines.filter((l) => !l.none && given.includes(l.student.clerkId));
  const first = [...justGiven, ...none];
  const all = [...first, ...lines.filter((l) => !first.includes(l))];
  const words = plainName(find);
  const shown = words
    ? all.filter((l) => nameHas(l.student.name, words))
    : everyone || !none.length
      ? all
      : first;
  const open = lines.find((l) => l.student.clerkId === sheet);
  const piled = (state: "incomplete" | "late") =>
    lines.flatMap((l) =>
      l.items.filter((x) => x.state === state).map((item) => ({ student: l.student, item }))
    );

  const assign = async () => {
    // the second press of a quick two comes before the button is drawn as busy
    if (pressed.current) return;
    pressed.current = true;
    setBusy(true);
    setProblem(null);
    const missed: string[] = [];
    const done: string[] = [];
    let said: string | null = null;
    for (const some of chunks(ready, LIST_MAX)) {
      const r = await actionGiveOffers({
        offers: some.map((l) => ({
          clerkId: l.student.clerkId,
          sets: l.items
            .filter((x) => x.state === "ready")
            .map((x) => ({ skillId: x.id, dueOn: x.dueOn })),
        })),
      }).catch(() => null);
      if (r?.ok) {
        done.push(...r.value.given);
        missed.push(
          // one who has homework by now is not a failure: the list shows it
          ...r.value.left.filter((x) => x.why !== "has").map((x) => x.clerkId)
        );
      } else {
        said ??= r?.error ?? "The connection dropped. Check the list, then try again.";
        missed.push(...some.map((l) => l.student.clerkId));
      }
    }
    await read();
    refresh();
    setGiven((was) => [...new Set([...done, ...was])]);
    if (missed.length) {
      const who = missed.map((id) => students.find((x) => x.clerkId === id)?.name ?? "a student");
      setProblem(said ?? `Not assigned to ${names(who, 6)}. Try again.`);
    }
    setBusy(false);
    pressed.current = false;
  };

  const write = !data.readOnly && may.length > 0 && (
    <button type="button" className={`${kit.quiet} ${s.own}`} onClick={() => assigning.open({})}>
      Write your own
    </button>
  );
  const top = (
    <Head title="Homework">
      <span className={s.wide}>{write}</span>
      <label className={s.find}>
        <Lens />
        <input
          type="search"
          value={find}
          placeholder="Find a student"
          aria-label="Find a student"
          autoComplete="off"
          onChange={(e) => setFind(e.target.value)}
        />
      </label>
    </Head>
  );
  if (!list)
    return (
      <div className={t.page}>
        {top}
        {failed ? (
          <section className={t.glass}>
            <Empty title="Homework didn't load" line="Check the connection and try again.">
              <button type="button" className={kit.go} onClick={() => void read()}>
                Try again
              </button>
            </Empty>
          </section>
        ) : (
          <div aria-busy="true" aria-label="Loading homework" className={s.page}>
            <div className={t.skeleton} data-wait-fade />
            <div className={t.skeleton} data-wait-fade style={{ height: 420 }} />
            <LoadingLogo />
          </div>
        )}
      </div>
    );

  const incomplete = piled("incomplete");
  const late = piled("late");
  return (
    <div className={t.page}>
      {top}
      <section className={`${t.glass} ${s.hero}`} data-done={!none.length || undefined}>
        <div role="status">
          {none.length ? (
            <>
              <h2>
                {none.length === 1
                  ? "1 Student Is Not Assigned Homework"
                  : `${none.length} Students Are Not Assigned Homework`}
              </h2>
              {(ready.length > 0 || reading) && (
                <p>
                  Assign them their personalized homework based off of their study plan and session
                  content.
                </p>
              )}
            </>
          ) : (
            <h2>
              <Check />
              <span>
                {have === 1 && lines.length === 1
                  ? "Your student has homework"
                  : have === lines.length
                    ? `All ${have} students have homework`
                    : `${have || "No"} ${have === 1 ? "student has" : "students have"} homework`}
              </span>
            </h2>
          )}
          {none.length > 0 && justGiven.length > 0 && (
            <p>
              Assigned to {justGiven.length} {justGiven.length === 1 ? "student" : "students"}.
            </p>
          )}
          {(problem || failed || (unread && !reading)) && (
            <p className={s.problem} role="alert">
              {problem ??
                (failed
                  ? "The list may be out of date. "
                  : "Some students' homework couldn't be chosen. ")}
              {!problem && (
                <button type="button" onClick={() => void read()}>
                  Try again
                </button>
              )}
            </p>
          )}
        </div>
        {none.length > 0 && !data.readOnly && (ready.length > 0 || reading) && (
          <button
            type="button"
            className={`${kit.go} ${s.all}`}
            disabled={reading && !busy}
            aria-busy={busy || undefined}
            onClick={() => void assign()}
          >
            {/* some have nothing to choose from: it says how many it is for */}
            {reading || ready.length === none.length
              ? "Assign all"
              : `Assign to ${ready.length} ${ready.length === 1 ? "student" : "students"}`}
          </button>
        )}
      </section>

      <div className={s.cols}>
        <section className={`${t.glass} ${s.list}`} aria-label="Assignments">
          <Rows
            lines={shown}
            onStudent={setSheet}
            onChoose={data.readOnly ? undefined : (id) => assigning.open({ start: id }, true)}
          />
          {!words && none.length > 0 && first.length < all.length && (
            <button
              type="button"
              className={s.every}
              aria-expanded={everyone}
              onClick={(e) => {
                if (!everyone) toNewRows(e);
                setEveryone(!everyone);
              }}
            >
              {everyone ? "Show fewer" : `Show all ${all.length} students`}
            </button>
          )}
        </section>
        {incomplete.length + late.length > 0 && (
          <div className={s.folders}>
            <Folder
              state="incomplete"
              one="incomplete assignment"
              of={incomplete}
              onStudent={setSheet}
            />
            <Folder state="late" one="late submission" of={late} onStudent={setSheet} />
          </div>
        )}
      </div>
      <span className={s.narrow}>{write}</span>

      <HomeworkSheet
        line={open}
        readOnly={data.readOnly}
        onClose={() => setSheet(null)}
        onOpen={(clerkId) => onGo({ student: clerkId })}
        onDrop={(clerkId, skillId) => setOff((was) => new Set([...was, `${clerkId} ${skillId}`]))}
        onChanged={() => {
          void read();
          refresh();
        }}
      />
    </div>
  );
}
