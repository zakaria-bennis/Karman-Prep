// The legal pages (terms, refunds, privacy, cookies) in the home page's world (founder, 2026-11-12), on the
// SAT Program page's frame like About and the FAQ: the title and its first line straight on the mist, beside
// a contents card whose numbered entries jump to each part; then the text itself on one rounded cream card
// (near-black at night), in one readable column. The legal words stay exactly as each page writes them; this
// is only the frame. Styles: legal.css. On a laptop or a wide iPad the contents stand beside the text instead and
// stay there (LegalIndex.tsx, legal-wide.css); on an upright iPad a small link in the
// bar leads back to the contents card once it is out of sight.
import type { ReactNode } from "react";
import LegalIndex from "./LegalIndex";

export type LegalPart = { id: string; title: string };

/** "5a. Pro Score Guarantee": its own number, "5a", and the words after it. */
const NUMBERED = /^(\d+[a-z]?)\.\s*/;

export default function LegalFrame({
  title,
  intro,
  contents,
  children,
}: {
  title: string;
  /** The page's first line(s) under the title. */
  intro: ReactNode;
  /** Each part of the text, in order, for the contents card. */
  contents: LegalPart[];
  /** The text: the page's own sections. */
  children: ReactNode;
}) {
  const entries = (
    <>
      <p>Contents</p>
      <ol>
        {contents.map((c, k) => (
          <li key={c.id}>
            {/* the number the part has in the text; a page whose parts have none counts them */}
            <a href={`#${c.id}`} data-n={c.title.match(NUMBERED)?.[1] ?? k + 1}>
              <span>{c.title.replace(NUMBERED, "")}</span>
            </a>
          </li>
        ))}
      </ol>
    </>
  );
  return (
    <>
      <section className="pg-hero lg-hero" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in pg-two co-in">
          <div className="pg-say">
            <h1>{title}</h1>
            <div className="lg-intro">{intro}</div>
          </div>
          <nav className="co-card lg-index" id="contents" aria-label="Contents">
            {entries}
          </nav>
        </div>
      </section>
      <section className="sect pg-sect co-tall lg-sect" aria-label={title}>
        <div className="mist" aria-hidden="true" />
        <div className="pg-in co-in">
          <LegalIndex>{entries}</LegalIndex>
          <article className="co-card legal">{children}</article>
        </div>
      </section>
      <a className="lg-up" href="#contents">
        Contents
      </a>
    </>
  );
}
