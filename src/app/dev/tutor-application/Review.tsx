// The last look: everything they said, part by part, each with its own way back. They scroll down it, and the button is at
// the end.
import { ASKED, SECTIONS, type Field, type FieldKey, type Section } from "./ask";
import { clock } from "./Video";
import { asks, readBack, text, type Application } from "./useApplication";
import { W } from "./words";
import s from "./form.module.css";

export default function Review({ app, onSend }: { app: Application; onSend: () => void }) {
  const { a } = app;
  const rows = (part: Section): [string, string, boolean?][] => {
    if (part === "videos")
      return [
        [W.review.reading, a.reading ? clock(a.reading.seconds) : ""],
        [W.review.math, a.math ? clock(a.math.seconds) : ""],
      ];
    const files: [string, string][] = [
      [W.review.score, a.score ?? ""],
      [W.review.resume, a.resume ?? ""],
    ];
    const said = ASKED.filter((x) => x.section === part)
      .flatMap((x): readonly Field[] => x.fields)
      .filter((f) => f.k !== "last" && asks(f, a))
      .map((f): [string, string, boolean?] =>
        f.k === "first"
          ? [W.review.name, `${text(a.first)} ${text(a.last)}`]
          : [f.short, readBack(f, a), f.kind === "long" && !!a[f.k as FieldKey]]
      );
    return part === "files" ? [...files, ...said] : said;
  };
  return (
    <div className={`${s.step} ${s.review}`}>
      <h1>{W.review.title}</h1>
      {(Object.keys(SECTIONS) as Section[]).map((part) => (
        <section key={part} aria-labelledby={`ta-part-${part}`}>
          <h2 id={`ta-part-${part}`}>{SECTIONS[part]}</h2>
          <button
            type="button"
            className={s.quiet}
            onClick={() => app.mend(part)}
            aria-label={`${W.review.change}: ${SECTIONS[part]}`}
          >
            {W.review.change}
          </button>
          <dl>
            {rows(part).map(([label, value, long]) => (
              <div key={label} data-long={long || undefined}>
                <dt>{label}</dt>
                <dd>{value || W.review.none}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <button type="button" className="btn" onClick={onSend}>
        <span className="lb">{W.review.go}</span>
      </button>
    </div>
  );
}
