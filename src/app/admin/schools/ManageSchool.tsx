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

export function ManageSchool({ school, nextDay }: { school: SchoolOnFile; nextDay: string }) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const [until, setUntil] = useState(nextDay);
  const [name, setName] = useState(school.name);
  const [email, setEmail] = useState("");
  const heading = useId();
  const { id: schoolId, standing } = school;
  const closed = standing === "closed";
  const day = formatLongDate(school.until);
  const act = (fn: () => Promise<Result>, after?: () => void) =>
    run(fn, (r) => {
      if (r.ok) after?.();
    });

  return (
    <>
      <button type="button" className={ui.btn} data-kind="small" onClick={() => setOpen(true)}>
        Manage
      </button>
      <Sheet open={open} close={() => setOpen(false)} title={school.name}>
        {/* said here too: the toast is behind this window */}
        <p className={said && !said.ok ? ui.problem : ui.note} role="status">
          {said?.text ??
            {
              free: `Free until ${day}.`,
              paid: `Paid until ${day}.`,
              over: `Its time ended ${day}.`,
              closed: `Closed ${formatLongDate(school.closedAt ?? school.until)}.`,
            }[standing]}
        </p>

        <form
          className={st.part}
          onSubmit={(e) => {
            e.preventDefault();
            act(() => setSchoolTime({ schoolId, until, paid: true }));
          }}
        >
          <label className={ui.field}>
            <span>New last day</span>
            <input
              className={ui.input}
              type="date"
              required
              value={until}
              onChange={(e) => setUntil(e.target.value)}
            />
          </label>
          <div className={st.buttons}>
            <button className={ui.btn} data-kind="main" disabled={pending}>
              Mark paid
            </button>
            <button
              type="button"
              className={ui.btn}
              disabled={pending || !until}
              onClick={() => act(() => setSchoolTime({ schoolId, until, paid: false }))}
            >
              {closed ? "Open again" : "Only move the day"}
            </button>
          </div>
        </form>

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
            Admins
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
                  onConfirm={() => act(() => removeSchoolAdmin({ schoolId, id: p.id }))}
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
                () => setEmail("")
              );
            }}
          >
            <label className={ui.field}>
              <span>Add an admin by email</span>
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
        </section>

        {!closed && (
          <div className={st.part}>
            <p className={ui.note}>
              Closing it puts its students on Free today, and its teachers can no longer open it.
              Nothing is deleted.
            </p>
            <Confirm
              sure="Close it now?"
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
