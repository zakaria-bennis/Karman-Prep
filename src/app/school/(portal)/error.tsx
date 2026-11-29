"use client";
// A page that could not be read: say so plainly and offer to try again.
import s from "../_portal/school.module.css";
import { Empty } from "../_portal/bits";

export default function SchoolError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className={s.page}>
      <div className={s.head} />
      <section className={s.glass}>
        <Empty
          art="calm"
          title="This page didn't load"
          action={
            <button type="button" className={s.go} onClick={reset}>
              Try again
            </button>
          }
        >
          Your classes are safe. It was a hiccup reading them.
        </Empty>
      </section>
    </div>
  );
}
