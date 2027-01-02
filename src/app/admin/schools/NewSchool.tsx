"use client";

// Make a school: its name, whether it has paid or was given free time, until which day, and its administrator's
// email (they get the school portal). The founder chooses and types the day each time: nothing is filled in.
// From a request, the name and email are filled in.
import { useId, useRef, useState } from "react";
import { Seg } from "../_portal/Seg";
import { DOUBLE_MS, Sheet, Toast, useAction } from "../_portal/client";
import { useFormDraft } from "../_portal/draft";
import ui from "../_portal/admin.module.css";
import { createSchool } from "./actions";

export function NewSchool({
  request,
}: {
  request?: { id: string; school: string; email: string };
}) {
  const { run, pending, said } = useAction();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { form, put, reset } = useFormDraft(`school:${request?.id ?? "new"}`, {
    name: request?.school ?? "",
    paid: null as boolean | null,
    until: "",
    adminEmail: request?.email ?? "",
  });
  const { name, paid, until, adminEmail } = form;
  const terms = useId();
  // the administrator is a student or a parent here: it said so, and the next press makes the school
  const [asked, setAsked] = useState(false);
  const shownAt = useRef(0);
  // what the button waits for, in the words of the fields above it (as Add a workshop says it)
  const missing = [
    !name.trim() && "a name",
    paid === null && "Paid until or Free until",
    !until && "a last day",
    !adminEmail.trim() && "an email",
  ].filter((m): m is string => !!m);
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
            if (paid === null) return;
            if (asked && Date.now() - shownAt.current < DOUBLE_MS) return;
            run(
              () =>
                createSchool({
                  name,
                  paid,
                  until,
                  adminEmail,
                  requestId: request?.id ?? "",
                  ...(asked ? { sure: true } : {}),
                }),
              (r) => {
                shownAt.current = Date.now();
                setAsked(!!(r as { ask?: boolean }).ask);
                setProblem(r.ok ? null : r.error);
                if (!r.ok) return;
                reset();
                setOpen(false);
              }
            );
          }}
        >
          <label className={ui.field}>
            <span>Name</span>
            <input
              className={ui.input}
              value={name}
              onChange={(e) => put({ name: e.target.value })}
            />
          </label>
          <div className={ui.field}>
            <span id={terms}>What this school has</span>
            <Seg group labelledBy={terms}>
              <button
                type="button"
                aria-pressed={paid === true}
                onClick={() => put({ paid: true })}
              >
                Paid until
              </button>
              <button
                type="button"
                aria-pressed={paid === false}
                onClick={() => put({ paid: false })}
              >
                Free until
              </button>
            </Seg>
            <input
              className={ui.input}
              type="date"
              required
              aria-label="Last day"
              value={until}
              onChange={(e) => put({ until: e.target.value })}
            />
          </div>
          <label className={ui.field}>
            <span>Administrator&apos;s email</span>
            <input
              className={ui.input}
              type="email"
              value={adminEmail}
              onChange={(e) => {
                put({ adminEmail: e.target.value });
                setAsked(false);
                setProblem(null);
              }}
            />
            <small className={ui.note}>
              If they have no account yet, an invite is sent by email.
            </small>
          </label>
          {/* said here: the toast is behind this window */}
          {problem && <p role="alert">{problem}</p>}
          <button className={ui.btn} data-kind="main" disabled={pending || missing.length > 0}>
            {pending ? "Making it" : asked ? "Make it with them" : "Make the school"}
          </button>
          {missing.length > 0 && (
            <small className={ui.note}>
              Still needs {new Intl.ListFormat("en-US").format(missing)}.
            </small>
          )}
        </form>
      </Sheet>
      {!open && <Toast said={said} />}
    </>
  );
}
