"use client";

// Under a change to an outside tutor's own session: whether the family is emailed about it, or the tutor still has to
// tell them. Asked as the sheet opens, since the founder can switch these emails on and off.
import { useEffect, useState } from "react";
import { hearsLine, type Hears as Who, type OwnMails } from "@/lib/tutor-portal/own-session-words";
import { actionOwnMails } from "./own-session-actions";
import s from "./schedule.module.css";

const NOBODY: Who = { student: false, parents: "off" };

export function Hears({
  student,
  what,
  before,
}: {
  student: { clerkId: string; first: string } | undefined;
  /** Null: nobody is emailed about it, whatever is switched on. */
  what: keyof OwnMails | null;
  /** What is said ahead of it, in the same breath. */
  before?: string;
}) {
  const [mails, setMails] = useState<{ of: string; is: OwnMails } | null>(null);
  const id = what ? student?.clerkId : undefined;
  useEffect(() => {
    if (!id) return;
    let on = true;
    actionOwnMails({ studentClerkId: id })
      .then((r) => on && r.ok && setMails({ of: id, is: r.value }))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [id]);
  const is = what ? mails?.is[what] : NOBODY;
  return (
    <p className={s.when}>
      {before} {student && is && hearsLine(is, student.first)}
      {/* its room, so the buttons under it don't move as it comes */}
      {student && !is && (
        <span aria-hidden="true" style={{ visibility: "hidden" }}>
          {hearsLine(NOBODY, student.first)}
        </span>
      )}
    </p>
  );
}
