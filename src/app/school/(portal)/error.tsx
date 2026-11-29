"use client";
// A page that could not be read: say so plainly and offer to try again.
import { Empty, Panel } from "@/components/portal-kit/kit";
import { Art } from "../_portal/bits";
import { GO } from "../_portal/btn";
import s from "../_portal/school.module.css";

export default function SchoolError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className={s.page}>
      <div className={s.head} />
      <Panel label="Not loaded">
        <Empty art={<Art name="calm" />} title="This page didn't load">
          Your classes are safe. It was a hiccup reading them.
        </Empty>
        <div className={s.center}>
          <button type="button" className={GO} onClick={reset}>
            Try again
          </button>
        </div>
      </Panel>
    </div>
  );
}
