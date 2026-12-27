// An admissions guide (/sat-prep/<country>/us-universities): an article to read, on one pane, with its parts
// listed beside it. Words: lib/marketing/search/guides. Styles: guide.css.
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { pathOf } from "@/lib/marketing/search/countries";
import { spokenIn, type GuideLang } from "@/lib/marketing/search/countries/languages";
import type { Country } from "@/lib/marketing/search/countries/types";
import { guideLanguages } from "@/lib/marketing/search/guides";
import { CHANCES, rateOf } from "@/lib/marketing/search/guides/chances";
import type { Block, GuideWords } from "@/lib/marketing/search/guides/types";
import { GUIDE_PAGE } from "@/lib/marketing/search/guides/words";
import { FOUNDER_SHOWN } from "@/lib/marketing/tutors";
import { FOUNDER_PAGE } from "../routes";
import { LanguageSwitch, TestButton } from "./pieces";

const past = (until: string | undefined, today: string) => until !== undefined && today > until;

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

function Chances({ about, lang }: { about: string; lang: GuideLang }) {
  const W = GUIDE_PAGE[lang];
  return (
    <figure className="gd-table">
      <table>
        <thead>
          <tr>
            {W.columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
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
                <b>{W.rate(rateOf(c))}</b>
                <i
                  aria-hidden="true"
                  style={{ "--rate": `${(c.admitted / c.applied) * 100}%` } as CSSProperties}
                />
                <span>{W.of(c.admitted, c.applied)}</span>
              </td>
              <td data-label="SAT">{W.sat(c.sat)}</td>
              <td data-label={W.aid}>
                <b>{W.dollars(c.average)}</b> {W.average} <span>{W.students(c.aided)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption>{about}</figcaption>
    </figure>
  );
}

function Piece({ block, today, lang }: { block: Block; today: string; lang: GuideLang }) {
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
  if ("chances" in block) return <Chances about={block.chances} lang={lang} />;
  return (
    <div className="gd-test">
      <TestButton label={block.test} />
    </div>
  );
}

export default function Guide({
  guide,
  country,
  lang = "en",
  today,
}: {
  guide: GuideWords;
  country: Country;
  lang?: GuideLang;
  today: string;
}) {
  const W = GUIDE_PAGE[lang];
  const [checked, title] = W.checked(FOUNDER_SHOWN.name).split(FOUNDER_SHOWN.name);
  const sections = guide.sections.filter((s) => !past(s.until, today));
  return (
    <>
      <section className="pg-hero sp gd-hero" id="top" {...spokenIn(lang)}>
        <div className="mist" aria-hidden="true" />
        <div className="sp-open">
          <LanguageSwitch lang={lang} at={guideLanguages(guide.slug)} />
          <h1>{guide.headline}</h1>
          <p className="sp-lede">{guide.lede}</p>
        </div>
      </section>
      <section className="sect pg-sect sp gd" aria-label={guide.headline} {...spokenIn(lang)}>
        <div className="mist" aria-hidden="true" />
        <div className="gd-in">
          <nav className="sp-glass gd-parts" aria-label={W.parts}>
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
                  <Piece key={i} block={b} today={today} lang={lang} />
                ))}
              </section>
            ))}
            <p className="gd-checked">
              {W.written(guide.updated)} {checked}
              <a href={FOUNDER_PAGE}>
                <bdi>{FOUNDER_SHOWN.name}</bdi>
              </a>
              {title}
              <a className="gd-back" href={pathOf(country, lang)}>
                {guide.back ?? `SAT prep in ${country.name}`}
              </a>
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
