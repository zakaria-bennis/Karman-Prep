// An admissions guide (/sat-prep/<country>/us-universities): an article to read, on one pane, with its parts
// listed beside it. Words: lib/marketing/search/guides. Styles: guide.css.
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { ROUTES } from "@/components/site/routes";
import type { Country } from "@/lib/marketing/search/countries/types";
import { CHANCES, rateOf } from "@/lib/marketing/search/guides/chances";
import type { Block, Guide as GuideWords } from "@/lib/marketing/search/guides/types";
import { TestButton } from "./pieces";

const past = (until: string | undefined, today: string) => until !== undefined && today > until;

/** "December 24, 2026", from the date's own parts: no time zone can move it. */
const dayInWords = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

/** **Bold** and [words](url), the two things a sentence in a guide can hold. */
const PIECE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/;
export function rich(text: string): ReactNode[] {
  return text.split(PIECE).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link)
      return (
        <a key={i} href={link[2]} rel={link[2].startsWith("/") ? undefined : "noopener"}>
          {link[1]}
        </a>
      );
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function Chances({ about }: { about: string }) {
  return (
    <figure className="gd-table">
      <table>
        <thead>
          <tr>
            <th scope="col">University</th>
            <th scope="col">International students admitted</th>
            <th scope="col">SAT</th>
            <th scope="col">Aid to international students, a year</th>
          </tr>
        </thead>
        <tbody>
          {CHANCES.map((c) => (
            <tr key={c.at}>
              <th scope="row">
                <a href={c.url} rel="noopener">
                  {c.at}
                </a>
              </th>
              <td className="gd-rate">
                <b>{rateOf(c)}</b>
                <i
                  aria-hidden="true"
                  style={{ "--rate": `${(c.admitted / c.applied) * 100}%` } as CSSProperties}
                />
                <span>
                  {c.admitted.toLocaleString("en-US")} of {c.applied.toLocaleString("en-US")}
                </span>
              </td>
              <td data-label="SAT">{c.sat}</td>
              <td data-label="Aid">
                <b>${c.average.toLocaleString("en-US")}</b> on average{" "}
                <span>for {c.aided.toLocaleString("en-US")} students</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption>{about}</figcaption>
    </figure>
  );
}

function Piece({ block, today }: { block: Block; today: string }) {
  if ("p" in block) return past(block.until, today) ? null : <p>{rich(block.p)}</p>;
  if ("list" in block)
    return (
      <ul>
        {block.list.map((item) => {
          const { text, until } =
            typeof item === "string" ? { text: item, until: undefined } : item;
          return past(until, today) ? null : <li key={text}>{rich(text)}</li>;
        })}
      </ul>
    );
  if ("points" in block)
    return (
      <dl>
        {block.points.map(([heading, text]) => (
          <div key={heading}>
            <dt>{heading}</dt>
            <dd>{rich(text)}</dd>
          </div>
        ))}
      </dl>
    );
  if ("calendar" in block)
    return (
      <table className="gd-when">
        <tbody>
          {block.calendar.map(([when, what]) => (
            <tr key={when}>
              <th scope="row">{when}</th>
              <td>{rich(what)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  if ("chances" in block) return <Chances about={block.chances} />;
  return (
    <div className="gd-test">
      <TestButton label={block.test} />
    </div>
  );
}

export default function Guide({
  guide,
  country,
  today,
}: {
  guide: GuideWords;
  country: Country;
  today: string;
}) {
  const sections = guide.sections.filter((s) => !past(s.until, today));
  return (
    <>
      <section className="pg-hero sp gd-hero" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="sp-open">
          <h1>{guide.headline}</h1>
          <p className="sp-lede">{guide.lede}</p>
        </div>
      </section>
      <section className="sect pg-sect sp gd" aria-label={guide.headline}>
        <div className="mist" aria-hidden="true" />
        <div className="gd-in">
          <nav className="sp-glass gd-parts" aria-label="In this guide">
            <ol>
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.title}</a>
                </li>
              ))}
            </ol>
          </nav>
          <article className="sp-glass gd-text">
            {sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`}>
                <h2 id={`${s.id}-title`}>{s.title}</h2>
                {s.blocks.map((b, i) => (
                  <Piece key={i} block={b} today={today} />
                ))}
              </section>
            ))}
            <p className="gd-checked">
              Written by Karman Prep. Last updated {dayInWords(guide.updated)}.{" "}
              <a href={`${ROUTES.satPrep}/${country.slug}`}>SAT prep in {country.name}</a>
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
