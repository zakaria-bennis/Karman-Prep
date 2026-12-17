// Small pieces the Schools and For tutors pages share: the tick, the numbered rows and the ticked card.

export function Tick() {
  return (
    <svg className="pg-tick" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" />
      <path d="M5.5 10.5l3 3 6-7" />
    </svg>
  );
}

/** The rows of a section as a numbered list, as on the SAT Program page. */
export function Moves({ rows }: { rows: [string, string][] }) {
  return (
    <ol className="pg-moves">
      {rows.map(([k, v]) => (
        <li key={k}>
          <b>{k}</b>
          <span>{v}</span>
        </li>
      ))}
    </ol>
  );
}

/** A cream card listing the rows with a tick each: the bold label, then its line. */
export function TickCard({ title, rows }: { title?: string; rows: [string, string][] }) {
  return (
    <article className="pg-terms au-ticks">
      {title ? <h3>{title}</h3> : null}
      <ul>
        {rows.map(([k, v]) => (
          <li key={k}>
            <Tick />
            <span>
              <b>{k}</b> {v}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}
