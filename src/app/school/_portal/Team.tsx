"use client";
// The school's people, for its admin: each opens in place to their classes and what can be done, a new
// one is added by email, and a class with nobody on it is handed to one of them where it stands.
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { OPEN, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { count } from "@/components/portal-kit/format";
import {
  changeRole,
  handClass,
  inviteMember,
  removeMember,
  resendInvite,
  revokeInvite,
} from "../admin-actions";
import { Problem, useAct } from "./act";
import { Ask } from "./Ask";
import { Chevron, Who } from "./bits";
import { GO, QUIET } from "./btn";
import Sheet from "./Sheet";
import { Tray } from "./Tray";
import { useCalm } from "./useCalm";
import { useTell } from "./Told";
import { Way } from "./Way";
import p from "./people.module.css";
import s from "./school.module.css";
import list from "@/components/portal-kit/select.module.css";

export interface TeamMember {
  userId: string;
  name: string;
  email: string | null;
  role: "admin" | "teacher";
  you: boolean;
  classes: { id: string; name: string; students: number }[];
  /** How many people that is: a student in two of the classes is one. */
  students: number;
}

type By = "name" | "classes" | "students";
const COLUMNS: { by: By; label: string }[] = [
  { by: "name", label: "Name" },
  { by: "classes", label: "Classes" },
  { by: "students", label: "Students" },
];
/** Fewer than this are read at a glance, with nothing to sort. */
const SORTS = 4;

/** The people in the order asked for; two the same stay in the order the school has them. */
export function sorted(members: readonly TeamMember[], by: By, down: boolean): TeamMember[] {
  const of = (m: TeamMember) => (by === "classes" ? m.classes.length : m.students);
  const order =
    by === "name"
      ? (a: TeamMember, b: TeamMember) => a.name.localeCompare(b.name)
      : (a: TeamMember, b: TeamMember) => of(a) - of(b);
  return [...members].sort((a, b) => (down ? order(b, a) : order(a, b)));
}

/** Whether the headings have reached the top of the window, with the names now passing under them. */
function useAtTop() {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(false);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const eye = new IntersectionObserver(
      ([e]) => setAt(e.intersectionRatio < 1 && e.boundingClientRect.top <= 0),
      { rootMargin: "-1px 0px 0px 0px", threshold: [0, 1] }
    );
    eye.observe(ref.current);
    return () => eye.disconnect();
  }, []);
  return [ref, at] as const;
}

const many = (n: number, one: string, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`;

export function Team({ members }: { members: TeamMember[] }) {
  const still = useCalm();
  const [head, atTop] = useAtTop();
  const [open, setOpen] = useState<string | null>(null);
  /** As the school has them until a column is pressed: names up from A, numbers down from the most. */
  const [sort, setSort] = useState<{ by: By; down: boolean } | null>(null);
  const shown = sort ? sorted(members, sort.by, sort.down) : members;
  const sortBy = (by: By) =>
    setSort((s) => (s?.by === by ? { by, down: !s.down } : { by, down: by !== "name" }));
  /** Two with the same name are told apart by their email, in the list and in what is asked of one. */
  const twin = (m: TeamMember) =>
    members.some((x) => x.userId !== m.userId && x.name === m.name) && !!m.email;
  return (
    <>
      {members.length >= SORTS && (
        // columns only where there is the width for them (people.module.css)
        <div
          ref={head}
          className={p.columns}
          data-at-top={atTop || undefined}
          role="group"
          aria-label="Sort by"
        >
          {COLUMNS.map(({ by, label }) => (
            <button
              key={by}
              type="button"
              aria-pressed={sort?.by === by}
              data-down={(sort?.by === by && sort.down) || undefined}
              onClick={() => sortBy(by)}
            >
              {label}
              <Chevron down />
            </button>
          ))}
        </div>
      )}
      <div className={s.scroll}>
        <ul className={p.list} data-columns={members.length >= SORTS || undefined}>
          {shown.map((m) => {
            const on = open === m.userId;
            const who = [twin(m) && m.email, m.role === "admin" && "Administrator"]
              .filter(Boolean)
              .join(", ");
            return (
              <li key={m.userId} data-open={on || undefined} className={p.one}>
                <button
                  type="button"
                  className={p.row}
                  aria-expanded={on}
                  onClick={() => setOpen(on ? null : m.userId)}
                >
                  <Who name={m.name} />
                  <span className={s.rowText}>
                    <b>
                      {m.name}
                      {m.you && (
                        <>
                          {" "}
                          <span className={s.aside}>You</span>
                        </>
                      )}
                    </b>
                    <small>
                      <span className={p.told}>
                        {[
                          who,
                          m.classes.length
                            ? `${many(m.classes.length, "class", "classes")}, ${many(m.students, "student")}`
                            : "no classes",
                        ]
                          .filter(Boolean)
                          .join(", ")
                          .replace(/^no/, "No")}
                      </span>
                      {/* beside the columns, which say the rest; a screen reader has the whole line above */}
                      {who && (
                        <span className={p.only} aria-hidden="true">
                          {who}
                        </span>
                      )}
                    </small>
                  </span>
                  <span className={p.number} aria-hidden="true">
                    {count(m.classes.length)}
                  </span>
                  <span className={p.number} aria-hidden="true">
                    {count(m.students)}
                  </span>
                  <Chevron down />
                </button>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div
                      className={p.more}
                      initial={still ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={still ? undefined : { height: 0, opacity: 0 }}
                      transition={still ? STILL : OPEN}
                    >
                      <div className={p.open}>
                        {m.email && <p className={`${s.says} ${p.email}`}>{m.email}</p>}
                        {m.classes.length > 0 && (
                          <ul className={p.work}>
                            {m.classes.map((c) => (
                              <li key={c.id}>
                                <Way href={`/school/classes/${c.id}`} className={p.workRow}>
                                  <span>{c.name}</span>
                                  <small>{many(c.students, "student")}</small>
                                </Way>
                              </li>
                            ))}
                          </ul>
                        )}
                        {!m.you && (
                          <MemberTools m={m} twin={twin(m)} onGone={() => setOpen(null)} />
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

function MemberTools({
  m,
  twin,
  onGone,
}: {
  m: TeamMember;
  /** Another has the same name. */
  twin: boolean;
  onGone: () => void;
}) {
  const who = twin ? `${m.name} (${m.email})` : m.name;
  const admin = m.role === "admin";
  return (
    <div className={p.does}>
      <Ask
        title={
          admin
            ? `Change ${m.name}’s role to teacher?`
            : `Change ${m.name}’s role to administrator?`
        }
        yes={admin ? "Make teacher" : "Make administrator"}
        no="Cancel"
        danger={false}
        act={() => changeRole({ userId: m.userId, role: admin ? "teacher" : "admin" })}
        trigger={(ask) => (
          <button type="button" className={QUIET} onClick={ask}>
            {admin ? "Make teacher" : "Make administrator"}
          </button>
        )}
      >
        {admin
          ? `${who} will have access to their own classes only, and not to billing.`
          : `${who} will have access to every class, the teachers and billing.`}
      </Ask>
      <Ask
        title={`Remove ${m.name}’s access?`}
        yes="Remove"
        no={`Keep ${m.name}`}
        act={() => removeMember({ userId: m.userId })}
        after={onGone}
        trigger={(ask) => (
          <button type="button" className={`${s.minor} ${p.last}`} data-tone="danger" onClick={ask}>
            Remove
          </button>
        )}
      >
        {who} will no longer have access to your school.
        {m.classes.length > 0 &&
          ` ${m.classes.length === 1 ? "Their class keeps its students and needs" : `Their ${m.classes.length} classes keep their students and need`} a new teacher.`}
      </Ask>
    </div>
  );
}

const ROLES = [
  { id: "teacher", label: "Teacher" },
  { id: "admin", label: "Administrator" },
] as const;

export function AddTeacher() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"teacher" | "admin">("teacher");
  const [sent, setSent] = useState<string | null>(null);
  const act = useAct();
  const show = () => {
    setSent(null);
    setEmail("");
    setRole("teacher");
    act.clear();
    setOpen(true);
  };
  return (
    <>
      <button type="button" className={GO} onClick={show}>
        Add a teacher
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={sent ? "Invited" : "Add a teacher"}
        small
      >
        {sent ? (
          <>
            <p className={s.says} role="status">
              {sent}
            </p>
            <div className={s.askEnd}>
              <button type="button" className={QUIET} onClick={show}>
                Add another
              </button>
              <button type="button" className={GO} data-first onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </>
        ) : (
          <form
            className={s.stack}
            onSubmit={(e) => {
              e.preventDefault();
              act.run(
                () => inviteMember({ email, role }),
                (r) => r.ok && setSent(r.message)
              );
            }}
          >
            <label className={s.field}>
              <span>Their school email</span>
              <input
                className={s.input}
                data-first
                type="email"
                inputMode="email"
                autoComplete="off"
                required
                maxLength={254}
                placeholder="teacher@school.org"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  act.clear();
                }}
              />
            </label>
            <Tray label="Role" id="add-role" options={ROLES} value={role} onChange={setRole} />
            <p className={s.says}>
              {role === "teacher"
                ? "Has access to their own classes."
                : "Has access to every class, the teachers and billing."}
            </p>
            <Problem of={act} />
            <button
              type="submit"
              className={GO}
              disabled={!email.trim()}
              aria-busy={act.pending || undefined}
            >
              Send invite
            </button>
          </form>
        )}
      </Sheet>
    </>
  );
}

/** A class with no teacher: pick one here and hand it over. */
export function HandOn({
  classId,
  name,
  teachers,
}: {
  classId: string;
  name: string;
  teachers: { userId: string; name: string; email?: string }[];
}) {
  const act = useAct();
  const tell = useTell();
  const [to, setTo] = useState("");
  const email = teachers.find((t) => t.userId === to)?.email;
  return (
    <li className={p.hand}>
      <Way href={`/school/classes/${classId}`} className={p.handName}>
        {name}
      </Way>
      <select
        className={`${s.input} ${list.select}`}
        aria-label={`Teacher for ${name}`}
        value={to}
        onChange={(e) => setTo(e.target.value)}
      >
        <option value="" disabled>
          Pick a teacher
        </option>
        {teachers.map((t) => (
          <option key={t.userId} value={t.userId}>
            {t.name}
          </option>
        ))}
      </select>
      {to && (
        <button
          type="button"
          className={QUIET}
          aria-busy={act.pending || undefined}
          onClick={() =>
            act.run(
              () => handClass({ classId, teacherUserId: to, from: null }),
              (r) => r.ok && tell(r.message)
            )
          }
        >
          Hand over
        </button>
      )}
      {email && <small className={p.whole}>{email}</small>}
      <Problem of={act} />
    </li>
  );
}

export function Invited({ id, email, line }: { id: string; email: string; line: string }) {
  const act = useAct();
  const [said, setSaid] = useState<string | null>(null);
  return (
    <li className={p.hand}>
      <span className={s.rowText}>
        <b>{email}</b>
        <small role="status">{said ?? line}</small>
        <Problem of={act} />
      </span>
      <span className={p.both}>
        <button
          type="button"
          className={s.minor}
          aria-label={`Send ${email} the invite again`}
          aria-busy={act.pending || undefined}
          onClick={() =>
            act.run(
              () => resendInvite({ inviteId: id }),
              (r) => r.ok && setSaid(r.message)
            )
          }
        >
          Send again
        </button>
        <Ask
          title="Cancel this invite?"
          yes="Cancel invite"
          act={() => revokeInvite({ inviteId: id })}
          trigger={(ask) => (
            <button type="button" className={s.minor} aria-label={`Cancel ${email}`} onClick={ask}>
              Cancel
            </button>
          )}
        >
          {email} will not be able to join your school with it. You can send a new invite later.
        </Ask>
      </span>
    </li>
  );
}

/** Reads the page again after a part of it could not be read. */
export function RetryButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={QUIET}
      aria-busy={pending || undefined}
      onClick={() => start(() => router.refresh())}
    >
      Try again
    </button>
  );
}
