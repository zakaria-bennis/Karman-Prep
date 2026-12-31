// Homework as the teacher sees it: the same tinted piece of glass the students have on theirs, in the
// same color for its side of the SAT, with how many have done it in place of their Start button.
import { outOf } from "@/components/portal-kit/format";
import { SortIcon } from "@/app/dashboard/student/_portal/SortIcon";
import { Chevron, Done } from "./bits";
import { Way } from "./Way";
import w from "./pieces.module.css";

export interface PieceView {
  id: string;
  title: string;
  kind: "rw" | "math" | "mixed";
  test: boolean;
  /** Its class, who it is for and when it is due. */
  line: string;
  done: number;
  of: number;
  late: boolean;
  /** Its own page, when that is not the homework's (a practice done in class). */
  href?: string;
}

export function Pieces({ pieces }: { pieces: readonly PieceView[] }) {
  return (
    <ul className={w.list}>
      {pieces.map((x) => (
        <li key={x.id}>
          <Way
            href={x.href ?? `/school/homework/${x.id}`}
            className={w.piece}
            data={{ kind: x.kind }}
            label={`${x.title}. ${x.line}. ${outOf(x.done, x.of)} done`}
          >
            <SortIcon sort={x.test ? "trial" : "skill"} />
            <span className={w.words}>
              <b>{x.title}</b>
              <small data-late={x.late || undefined}>{x.line}</small>
            </span>
            <Done done={x.done} of={x.of} late={x.late} />
            <Chevron />
          </Way>
        </li>
      ))}
    </ul>
  );
}
