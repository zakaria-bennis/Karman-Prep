"use client";
/*
 * Assign: what, to whom, and by when, with the piece itself beside it, drawn as the students will find
 * it on their Homework. It opens on the class's weakest skill, the whole class and a week from now, so
 * the usual assignment is one press.
 */
import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { CardMark } from "@/app/dashboard/student/_portal/cards/CardMark";
import { LEVELS } from "@/app/dashboard/student/_portal/skills72";
import work from "@/app/dashboard/student/_portal/homework.module.css";
import { addDays } from "@/lib/student/homework-model";
import { PIECE_QUESTIONS, dayWords, pieceLine, type PieceKind } from "@/lib/school/piece";
import { assignWork } from "../actions";
import { Problem, useAct } from "./act";
import { levelOf, skillPlaces, stillLearning, type AssignKit, type AssignStart } from "./assignKit";
import { Found } from "./bits";
import { GO } from "./btn";
import Sheet from "./Sheet";
import { useTell } from "./Told";
import { Tray } from "./Tray";
import { useCalm } from "./useCalm";
import a from "./assign.module.css";
import s from "./school.module.css";

// the student's own piece of homework, from their Homework page
const Item = dynamic(() =>
  import("@/app/dashboard/student/_portal/HomeworkBits").then((m) => m.Item)
);

const WHAT = [
  { id: "skill_practice", label: "Skill" },
  { id: "domain_quiz", label: "Area quiz" },
  { id: "full_length_test", label: "Test" },
] as const;

/** A week from today, or the school's last day when that comes first. */
const firstDue = ({ today, lastDay }: AssignKit): string => {
  const week = addDays(today, 7);
  return lastDay > today && lastDay < week ? lastDay : week;
};

type Whom = "all" | "learning" | "pick";

export default function AssignSheet({
  kit,
  start,
  open,
  onClose,
}: {
  kit: AssignKit;
  start: AssignStart;
  open: boolean;
  onClose: () => void;
}) {
  const act = useAct();
  const tell = useTell();
  const still = useCalm();
  const first =
    kit.classes.find((c) => c.id === start.classId) ??
    (kit.classes.length === 1 ? kit.classes[0] : undefined);
  const [to, setTo] = useState<string[]>(first ? [first.id] : []);
  const picked = kit.classes.filter((c) => to.includes(c.id));
  const one = picked.length === 1 ? picked[0] : null;
  const [kind, setKind] = useState<PieceKind>("skill_practice");
  const [skill, setSkill] = useState<string | null>(
    start.skillId ?? (first ?? kit.classes[0])?.suggestions[0]?.skillId ?? null
  );
  const [domain, setDomain] = useState<string | null>(null);
  const [whom, setWhom] = useState<Whom>(start.seatIds ? "pick" : "all");
  const [seats, setSeats] = useState<string[]>(start.seatIds ?? []);
  const [due, setDue] = useState(() => firstDue(kit));
  const [own, setOwn] = useState(false);
  const [find, setFind] = useState("");
  const [sent, setSent] = useState(false);
  const [press] = useState(() => crypto.randomUUID());
  /** The choice the last press was made with: another choice is not what went wrong. */
  const [tried, setTried] = useState("");

  const places = useMemo(() => skillPlaces(kit.domains), [kit.domains]);
  const names = useMemo(
    () => new Map(kit.domains.flatMap((d) => d.skills.map((k) => [k.id, { ...k, math: d.math }]))),
    [kit.domains]
  );
  const everyone = picked.flatMap((c) => c.students);
  const learning =
    one && kind === "skill_practice" && skill ? stillLearning(one.students, places.get(skill)) : [];
  // "still learning it" only says something when it is some of the class
  const some = learning.length > 0 && one !== null && learning.length < one.students.length;
  const who: Whom = whom === "learning" && !some ? "all" : one ? whom : "all";
  const only = who === "all" ? null : who === "learning" ? learning.map((x) => x.seatId) : seats;

  const suggestions = one
    ? one.suggestions
    : (picked.length ? picked : kit.classes)
        .flatMap((c) =>
          c.suggestions.slice(0, 1).map((x) => ({ ...x, why: `${c.name}, ${x.why}` }))
        )
        .filter((x, i, all) => all.findIndex((y) => y.skillId === x.skillId) === i)
        .slice(0, 3);
  // the skill the sheet was opened on leads the list, where it can be seen
  const opened = start.skillId ? names.get(start.skillId) : undefined;
  const leading = [
    ...(opened && !suggestions.some((x) => x.skillId === opened.id)
      ? [{ skillId: opened.id, name: opened.name, why: undefined }]
      : []),
    ...suggestions,
  ];
  // so do the students it was opened for, then everyone by name
  const people = [...(one?.students ?? [])].sort(
    (x, y) =>
      Number(start.seatIds?.includes(y.seatId) ?? false) -
        Number(start.seatIds?.includes(x.seatId) ?? false) || x.name.localeCompare(y.name)
  );
  const q = find.trim().toLowerCase();
  const lists = kit.domains
    .map((d) => ({
      ...d,
      skills: q
        ? d.skills.filter((k) => `${k.name} ${d.label}`.toLowerCase().includes(q))
        : d.skills,
    }))
    .filter((d) => d.skills.length);

  const target = kind === "skill_practice" ? skill : kind === "domain_quiz" ? domain : null;
  const choice = JSON.stringify([to, kind, target, due, own, only]);
  const gone = due < kit.today;
  const ready =
    to.length > 0 &&
    (kind === "full_length_test" || target !== null) &&
    only?.length !== 0 &&
    !gone;
  const title =
    kind === "full_length_test"
      ? "Full-length practice test"
      : kind === "skill_practice"
        ? `Practice: ${names.get(skill ?? "")?.name ?? "pick a skill"}`
        : domain
          ? // the students' own name for it: this is the piece as they see it
            `Domain quiz: ${kit.domains.find((d) => d.id === domain)?.label}`
          : "Domain quiz: pick an area";
  const math =
    kind === "skill_practice"
      ? names.get(skill ?? "")?.math
      : kit.domains.find((d) => d.id === domain)?.math;
  const tint = kind === "full_length_test" || math === undefined ? "mixed" : math ? "math" : "rw";
  const count = only?.length ?? everyone.length;

  const send = () => {
    setTried(choice);
    act.run(
      () =>
        assignWork({
          press,
          classIds: to,
          kind,
          targetId: target,
          dueOn: due,
          ...(kind !== "full_length_test" && own ? { personalized: true } : {}),
          ...(only ? { seatIds: only } : {}),
        }),
      (r) => {
        if (!r.ok) return;
        setSent(true);
        tell(r.message);
        window.setTimeout(onClose, 900);
      }
    );
  };

  // The class's card stands at the row's end, and only once it is earned: an empty card in front of
  // the name read as a checkbox left unticked, on the chosen row too.
  const skillRow = (id: string, name: string, small?: string) => {
    const level = levelOf(
      everyone.length ? everyone : kit.classes.flatMap((c) => c.students),
      places.get(id) ?? 0
    );
    return (
      <li key={id}>
        <button
          type="button"
          className={a.skill}
          aria-pressed={skill === id}
          onClick={() => setSkill(id)}
        >
          <span>
            {name}
            {small && <small>{small}</small>}
          </span>
          {level > 0 && (
            <span
              role="img"
              aria-label={`Most are at ${LEVELS[level]}`}
              title={`Most are at ${LEVELS[level]}`}
            >
              <CardMark level={level} size={26} />
            </span>
          )}
        </button>
      </li>
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Assign"
      wide
      foot={
        <div className={a.foot}>
          <Problem of={{ problem: tried === choice ? act.problem : null }} />
          <button
            type="button"
            className={GO}
            disabled={!ready || sent}
            aria-busy={(act.pending && !sent) || undefined}
            onClick={send}
          >
            {sent
              ? "Assigned"
              : !to.length
                ? "Pick a class"
                : target === null && kind !== "full_length_test"
                  ? kind === "domain_quiz"
                    ? "Pick an area"
                    : "Pick a skill"
                  : only?.length === 0
                    ? "Pick a student"
                    : gone
                      ? "Pick a later day"
                      : `Assign${count ? ` to ${count}` : ""}, due ${dayWords(due, kit.today)}`}
          </button>
        </div>
      }
    >
      <div className={a.two}>
        <div className={a.choose}>
          <section className={a.group} aria-label="What">
            <Tray
              label="What"
              id="assign-what"
              options={WHAT}
              value={kind}
              onChange={(k) => setKind(k)}
            />
            {kind === "skill_practice" && (
              <>
                <input
                  className={s.input}
                  type="search"
                  placeholder="Find a skill"
                  aria-label="Find a skill"
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                />
                <Found n={q ? lists.reduce((n, d) => n + d.skills.length, 0) : null} />
                <div className={a.list} data-lenis-prevent>
                  {!q && leading.length > 0 && (
                    <section>
                      <h3>Suggested</h3>
                      <ul>{leading.map((x) => skillRow(x.skillId, x.name, x.why))}</ul>
                    </section>
                  )}
                  {lists.map((d) => (
                    <section key={d.id}>
                      <h3>{d.label}</h3>
                      <ul>{d.skills.map((k) => skillRow(k.id, k.name))}</ul>
                    </section>
                  ))}
                  {!lists.length && <p className={s.note}>No skill by that name</p>}
                </div>
              </>
            )}
            {kind === "domain_quiz" && (
              <div className={`${a.list} ${a.whole}`}>
                <ul>
                  {kit.domains.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        className={a.skill}
                        aria-pressed={domain === d.id}
                        onClick={() => setDomain(d.id)}
                      >
                        <span>{d.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {kind === "full_length_test" && (
              <p className={s.says}>
                Their next full-length practice test.{kit.examNote ? ` ${kit.examNote}.` : ""}
              </p>
            )}
          </section>
        </div>

        <div className={a.choose}>
          <section className={a.group}>
            <h3>To</h3>
            {kit.classes.length > 1 && (
              <div className={s.chips}>
                {kit.classes.map((c) => {
                  const on = to.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={s.chip}
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => {
                        setTo(on ? to.filter((x) => x !== c.id) : [...to, c.id]);
                        setSeats([]);
                        setWhom("all");
                      }}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            )}
            {one && !one.students.length && (
              <p className={s.says}>
                {kit.classes.length > 1 ? "No students yet." : `${one.name} has no students yet.`}{" "}
                Those who join get it too.
              </p>
            )}
            {one && one.students.length > 0 && (
              <Tray
                label="Who"
                id="assign-who"
                options={[
                  { id: "all", label: "Everyone", count: one.students.length },
                  ...(some
                    ? [
                        {
                          id: "learning",
                          label: "Still learning it",
                          count: learning.length,
                        } as const,
                      ]
                    : []),
                  { id: "pick", label: "Pick" },
                ]}
                value={who}
                onChange={(w: Whom) => setWhom(w)}
              />
            )}
            {one && who === "pick" && (
              <div className={`${s.chips} ${a.people}`}>
                {people.map((x) => {
                  const on = seats.includes(x.seatId);
                  return (
                    <button
                      key={x.seatId}
                      type="button"
                      className={s.chip}
                      role="checkbox"
                      aria-checked={on}
                      onClick={() =>
                        setSeats(on ? seats.filter((y) => y !== x.seatId) : [...seats, x.seatId])
                      }
                    >
                      {x.name}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {kind !== "full_length_test" && (
            <button
              type="button"
              role="switch"
              aria-checked={own}
              className={a.own}
              onClick={() => setOwn(!own)}
            >
              <span>
                Personalized
                <small>
                  {own
                    ? "Each student gets their own questions, at their level"
                    : "Off: everyone gets the same questions, with the answers in the same order"}
                </small>
              </span>
              <i aria-hidden="true" />
            </button>
          )}

          <section className={a.group}>
            <h3>Due</h3>
            <div className={a.week}>
              {Array.from({ length: 7 }, (_, i) => addDays(kit.today, i + 1)).map((day) => {
                const at = new Date(`${day}T12:00:00Z`);
                return (
                  <button
                    key={day}
                    type="button"
                    className={a.day}
                    aria-pressed={due === day}
                    aria-label={at.toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                    onClick={() => setDue(day)}
                  >
                    <small>
                      {at.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
                    </small>
                    <b>{at.getUTCDate()}</b>
                  </button>
                );
              })}
            </div>
            <label className={a.later}>
              Another day
              <input
                type="date"
                className={s.input}
                value={due}
                min={kit.today}
                onChange={(e) => e.target.value && setDue(e.target.value)}
              />
            </label>
            {due > kit.lastDay && kit.lastDay >= kit.today && (
              <p className={s.says} role="status">
                That is after your school&apos;s last day, {dayWords(kit.lastDay, kit.today)}.
              </p>
            )}
          </section>

          <section className={a.group}>
            <h3>What they&apos;ll see</h3>
            {/* the student's own piece, not a picture of it: it cannot be pressed here */}
            <motion.div
              className={`${work.homework} ${a.preview}`}
              inert
              animate={sent && !still ? { y: -18, scale: 0.97, opacity: 0 } : { y: 0, opacity: 1 }}
              transition={still ? STILL : OPEN}
            >
              <ul>
                <Item
                  key={`${kind} ${target}`}
                  work={{
                    id: "preview",
                    kind: tint,
                    sort: "skill",
                    name: title,
                    much: pieceLine(PIECE_QUESTIONS[kind], due, kit.today),
                    state: "todo",
                  }}
                  onStart={() => undefined}
                />
              </ul>
            </motion.div>
          </section>
        </div>
      </div>
    </Sheet>
  );
}
