// Where a question was missed: the plain picture Homework has for that kind of work (a sun, a watch, papers,
// a skill's four squares), then its place there:
// "Daily 10, question 4", "Full-length exam 5, module 2, question 22".
import { SortIcon } from "@/app/dashboard/student/_portal/SortIcon";
import { MODES, type Asked } from "@/app/dashboard/student/_portal/mistakeLogData";
import { placeWords } from "@/lib/tutor-portal/steps";
import s from "./session.module.css";

export function WhereFrom({ q }: { q: Pick<Asked, "mode" | "sessionName" | "number" | "place"> }) {
  return (
    <span className={s.from}>
      <SortIcon sort={q.mode} />
      <span>
        {q.mode === "skill" ? MODES.skill : q.sessionName}, {placeWords(q)}
      </span>
    </span>
  );
}
