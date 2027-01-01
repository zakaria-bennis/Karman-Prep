"use client";

// Under a change to an outside tutor's own session: whether the family is emailed about it, or the tutor still has to
// tell them. Asked as the sheet opens, since the founder can switch these emails on and off.
import { useEffect, useState } from "react";
import { hearsLine, type OwnMails } from "@/lib/tutor-portal/own-session-words";
import { actionOwnMails } from "./own-session-actions";
import s from "./schedule.module.css";

export function Hears({
  student,
  what,
  before,
}: {
  student: { clerkId: string; first: string } | undefined;
  what: keyof OwnMails;
  /** What is said ahead of it, in the same breath. */
  before?: string;
}) {
  const [mails, setMails] = useState<{ of: string; is: OwnMails } | null>(null);
  const id = student?.clerkId;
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
  const line = student && mails && hearsLine(mails.is[what], student.first);
  return (
    <p className={s.when}>
      {before} {line}
      {/* its room, so the buttons under it don't move as it comes */}
      {student && !mails && (
        <span aria-hidden="true" style={{ visibility: "hidden" }}>
          {hearsLine({ student: false, parents: "off" }, student.first)}
        </span>
      )}
    </p>
  );
}
