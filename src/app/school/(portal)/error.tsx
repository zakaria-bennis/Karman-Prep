"use client";
// A page that could not be read: say so plainly and offer to try again.
import { ErrorPanel } from "../_portal/Missing";
import s from "../_portal/school.module.css";

export default function SchoolError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className={s.page}>
      <ErrorPanel error={error} reset={reset} />
    </div>
  );
}
