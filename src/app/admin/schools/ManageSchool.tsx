"use client";

// One school, opened from its row: its last day and whether it is paid, its name, who runs it, and closing it.
import { useId, useState } from "react";
import { formatLongDate } from "@/lib/school/terms";
import type { SchoolOnFile } from "@/lib/admin/school-requests";
import { Confirm, Sheet, Toast, useAction, type Result } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import st from "./schools.module.css";
import {
  addSchoolAdmin,
  closeSchool,
  removeSchoolAdmin,
  renameSchool,
  setSchoolTime,
  settleRequest,
} from "./school-actions";

/** A last day, and the button that sets it. */
function DayForm(p: {
  label: string;
  start: string;
  button: string;
  /** What it asks before it is done. */
  sure?: (until: string) => string;
  pending: boolean;
  save: (until: string) => void;
}) {
  const [until, setUntil] = useState(p.start);
  return (
    <form
      className={st.part}
      onSubmit={(e) => {
        e.preventDefault();
        if (!p.sure) p.save(until);
      }}
    >
      <label className={ui.field}>
        <span>{p.label}</span>
        <span className={st.line}>
          <input
            className={ui.input}
            type="date"
            required
            value={until}
            onChange={(e) => setUntil(e.target.value)}
          />
          {p.sure ? (
            <Confirm
              kind="main"
              sure={p.sure(until)}
              disabled={p.pending || !until}
              onConfirm={() => p.save(until)}
            >
              {p.button}
            </Confirm>
          ) : (
            <button className={ui.btn} disabled={p.pending || !until}>
              {p.button}
            </button>
          )}
        </span>
      </label>
    </form>
  );
}

export function ManageSchool({
  school,
  paidDay,
  sameDay,
}: {
  school: SchoolOnFile;
  /** What "Mark paid" starts with. */
  paidDay: string;
  /** What only moving the day, or opening it again, starts with. */
  sameDay: string;
}) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(school.name);
  const [email, setEmail] = useState("");
  const heading = useId();
  const { id: schoolId, standing } = school;
  const closed = standing === "closed";
  const day = formatLongDate(school.until);
  /** What is said about the administrators is said beside them: the top may be out of sight. */
  const [people, setPeople] = useState(false);
  const act = (fn: () => Promise<Result>, after?: () => void, aboutPeople = false) =>
    run(
      () => {
        setPeople(aboutPeople);
        return fn();
      },
      (r) => {
        if (r.ok) after?.();
      }
    );
  const top = people ? null : said;

  return (
    <>
      <button type="button" className={ui.btn} data-kind="small" onClick={() => setOpen(true)}>
        Manage
      </button>
      <Sheet open={open} close={() => setOpen(false)} title={school.name}>
        {/* said here too: the toast is behind this window */}
        <p className={top && !top.ok ? ui.problem : ui.note} role="status">
          {top?.text ??
            {
              free: `Free until ${day}.`,
              paid: `Paid until ${day}.`,
              over: `The license ended ${day}.`,
              closed: `Closed ${formatLongDate(school.closedAt ?? school.until)}.`,
            }[standing]}
        </p>

        {/* each starts over when the school's day has changed */}
        <DayForm
          key={`paid ${paidDay}`}
          label="Paid until"
          start={paidDay}
          button="Mark paid"
          sure={(until) => `Paid until ${formatLongDate(until)}?`}
          pending={pending}
          save={(until) => act(() => setSchoolTime({ schoolId, until, paid: true }))}
        />
        <DayForm
          key={`same ${sameDay}`}
          label={closed ? "Open until" : "Last day"}
          start={sameDay}
          button={closed ? "Reopen" : "Change the day"}
          pending={pending}
          save={(until) => act(() => setSchoolTime({ schoolId, until, paid: false }))}
        />

        <form
          className={st.part}
          onSubmit={(e) => {
            e.preventDefault();
            act(() => renameSchool({ schoolId, name }));
          }}
        >
          <label className={ui.field}>
            <span>Name</span>
            <span className={st.line}>
              <input
                className={ui.input}
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
              />
              <button
                className={ui.btn}
                disabled={pending || !name.trim() || name.trim() === school.name}
              >
                Save
              </button>
            </span>
          </label>
        </form>

        <section className={st.part} aria-labelledby={heading}>
          <h3 id={heading} className={ui.sub3}>
            Administrators
          </h3>
          <ul className={st.people}>
            {[
              ...school.admins.map((a) => ({ id: a.userId, email: a.email, asked: false })),
              ...school.invited.map((i) => ({ ...i, asked: true })),
            ].map((p) => (
              <li key={p.id}>
                <span>
                  {p.email}
                  {p.asked && <small>Invited</small>}
                </span>
                <Confirm
                  disabled={pending}
                  onConfirm={() =>
                    act(() => removeSchoolAdmin({ schoolId, id: p.id }), undefined, true)
                  }
                >
                  Remove
                </Confirm>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act(
                () => addSchoolAdmin({ schoolId, email }),
                () => setEmail(""),
                true
              );
            }}
          >
            <label className={ui.field}>
              <span>Add an administrator by email</span>
              <span className={st.line}>
                <input
                  className={ui.input}
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <button className={ui.btn} disabled={pending || !email.trim()}>
                  Add
                </button>
              </span>
            </label>
          </form>
          <p className={people && said && !said.ok ? ui.problem : ui.note} role="status">
            {people && said?.text}
          </p>
        </section>

        {!closed && (
          <div className={st.part}>
            <p className={ui.note}>
              Closing the school moves its students to the Free plan today and ends access for its
              teachers and administrators. Nothing is deleted.
            </p>
            <Confirm
              sure="Close the school now?"
              disabled={pending}
              onConfirm={() => act(() => closeSchool({ schoolId }))}
            >
              Close the school
            </Confirm>
          </div>
        )}
      </Sheet>
      {!open && <Toast said={said} />}
    </>
  );
}

/** The other answer to a request, and its way back. */
export function SettleRequest({ id, goingAhead }: { id: string; goingAhead: boolean }) {
  const { run, pending, said } = useAction();
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        disabled={pending}
        onClick={() => run(() => settleRequest({ id, goingAhead }))}
      >
        {goingAhead ? "Put back" : "Not going ahead"}
      </button>
      <Toast said={said} />
    </>
  );
}
