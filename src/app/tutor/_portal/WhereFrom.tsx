// Where a question was missed: the student portal's own picture for that kind of work (the Daily 10's sun,
// the Time Trial's watch, a full-length exam's papers, a skill set's four squares), then its place there:
// "Daily 10, question 4", "Full-length exam 5, module 2, question 22".
import { Icon } from "@/app/dashboard/student/_portal/practice";
import { SortIcon } from "@/app/dashboard/student/_portal/SortIcon";
import { MODES, type Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { placeWords } from "@/lib/tutor-portal/steps";
import s from "./session.module.css";

export function WhereFrom({ q }: { q: Pick<Asked, "mode" | "sessionName" | "number" | "place"> }) {
  return (
    <span className={s.from}>
      {q.mode === "skill" ? <SortIcon sort="skill" /> : <Icon name={q.mode} size={22} />}
      <span>
        {q.mode === "skill" ? MODES.skill : q.sessionName}, {placeWords(q)}
      </span>
    </span>
  );
}
