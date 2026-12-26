// A class as its students: a round piece of glass for each, by their initials, lit when they have done
// it (practiced this week, finished the work, come in). Never who has not: those are plain glass.
import { initials } from "./bits";
import c from "./seats.module.css";

export interface Seat {
  id: string;
  name: string;
  on: boolean;
}

export function Seats({ people, label }: { people: readonly Seat[]; label: string }) {
  return (
    <span className={c.seats} role="img" aria-label={label}>
      {people.map((p, i) => (
        <i
          key={p.id}
          data-on={p.on || undefined}
          title={p.name}
          style={{ animationDelay: `${Math.min(i, 30) * 12}ms` }}
        >
          {initials(p.name)}
        </i>
      ))}
    </span>
  );
}
