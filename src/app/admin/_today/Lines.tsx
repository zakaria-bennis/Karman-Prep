"use client";

// The line under the ring that changes slowly, as the student's does, saying what the last seven days
// brought. Only what was read is said; nothing is said of a week with nothing in it.
import { Ticker } from "@/app/dashboard/student/_portal/HomeworkBuddy";
import hw from "@/app/dashboard/student/_portal/homework.module.css";
import t from "./today.module.css";

export default function Lines({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <div className={`${hw.homework} ${t.lines}`}>
      <Ticker lines={lines} />
    </div>
  );
}
