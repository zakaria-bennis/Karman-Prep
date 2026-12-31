"use client";

// Make a school: its name, when the free year ends, and its admin's email (they get the school portal).
// From a request, the name and email are filled in.
import { useState } from "react";
import { Sheet, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import { createSchool } from "./actions";

export function NewSchool({
  defaultEnd,
  request,
}: {
  defaultEnd: string;
  request?: { id: string; school: string; email: string };
}) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [name, setName] = useState(request?.school ?? "");
  const [freeUntil, setFreeUntil] = useState(defaultEnd);
  const [adminEmail, setAdminEmail] = useState(request?.email ?? "");
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind={request ? "small" : "main"}
        onClick={() => setOpen(true)}
      >
        {request ? "Make school" : "New school"}
      </button>
      <Sheet
        open={open}
        close={() => setOpen(false)}
        title={request ? request.school : "New school"}
      >
        <form
          className={ui.stack}
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => createSchool({ name, freeUntil, adminEmail, requestId: request?.id ?? "" }),
              (r) => {
                setProblem(r.ok ? null : r.error);
                if (r.ok) setOpen(false);
              }
            );
          }}
        >
          <label className={ui.field}>
            <span>Name</span>
            <input className={ui.input} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className={ui.field}>
            <span>Free until</span>
            <input
              className={ui.input}
              type="date"
              value={freeUntil}
              onChange={(e) => setFreeUntil(e.target.value)}
            />
          </label>
          <label className={ui.field}>
            <span>Admin&apos;s email</span>
            <input
              className={ui.input}
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
            />
            <small className={ui.note}>With no account yet, they get an invite by email.</small>
          </label>
          {/* said here: the toast is behind this window */}
          {problem && <p role="alert">{problem}</p>}
          <button className={ui.btn} data-kind="main" disabled={pending}>
            {pending ? "Making it" : "Make the school"}
          </button>
        </form>
      </Sheet>
      {!open && <Toast said={said} />}
    </>
  );
}
