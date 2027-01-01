// The last look: everything they said, part by part, each with its own way back. They scroll down it, and the button is at
// the end.
import { ASKED, SECTIONS, type Field, type Section } from "@/lib/apply/ask";
import { asks, clock, text, type Kind } from "@/lib/apply/rules";
import { readBack, type Application } from "./useApplication";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import s from "./form.module.css";

export default function Review({
  app,
  sending,
  onSend,
}: {
  app: Application;
  /** Pressed: it goes as soon as the files are in. */
  sending: boolean;
  onSend: () => void;
}) {
  const { a, files, going } = app;
  const on = Object.values(going);
  const percent = (n: number) => Math.min(99, Math.floor(n * 100));
  const file = (k: Kind) => {
    const way = going[k];
    if (way !== undefined) return W.review.uploading(percent(way));
    return files[k] && (files[k].seconds === null ? files[k].name : clock(files[k].seconds));
  };
  const rows = (part: Section): [string, string][] => {
    if (part === "videos")
      return [
        [W.review.reading, file("reading") ?? ""],
        [W.review.math, file("math") ?? ""],
      ];
    const files: [string, string][] = [
      [W.review.score, file("score") ?? ""],
      [W.review.resume, file("resume") ?? ""],
    ];
    const said = ASKED.filter((x) => x.section === part)
      .flatMap((x): readonly Field[] => x.fields)
      .filter((f) => f.k !== "last" && asks(f, a))
      .map((f): [string, string] =>
        f.k === "first"
          ? [W.review.name, `${text(a.first)} ${text(a.last)}`]
          : [f.short, readBack(f, a)]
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
            {rows(part).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || W.review.none}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {sending && on.length ? (
        <p className={s.line} role="status">
          {W.review.waiting(percent(on.reduce((x, y) => x + y, 0) / on.length))}
        </p>
      ) : null}
      {app.note ? (
        <p className={s.problem} role="alert">
          <span>{app.note}</span>
        </p>
      ) : null}
      <button type="button" className="btn" onClick={onSend} disabled={sending}>
        <span className="lb">{sending ? W.review.sending : W.review.go}</span>
      </button>
    </div>
  );
}
