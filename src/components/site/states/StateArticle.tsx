// A state's page as an article to read (/sat-scores/<state>): its title on the sky, then one pane of words and
// tables, with the state's own picture standing still behind it (StateBackdrop.tsx). Words and numbers:
// lib/marketing/search/states/<state>.ts, in the shape of article.ts. Styles: state-article.css.
import { Fragment } from "react";
import {
  nextDatesLine,
  type School,
  type ScoreTable,
  type StateArticle as Article,
  type StateBlock,
} from "@/lib/marketing/search/states/article";
import { rich } from "../search/Guide";
import { TestButton } from "../search/pieces";
import OtherStates from "./OtherStates";
import { ARTICLE_ID } from "./StateBackdrop";

function Name({ school: { name, logo } }: { school: School }) {
  return (
    <span className="sa-school">
      {logo ? (
        <span className="sa-logo">
          {["", "night/"].map((hour) => (
            // the name stands beside it, so the logo itself says nothing twice
            // eslint-disable-next-line @next/next/no-img-element -- a small SVG, served as it is
            <img
              key={hour}
              className={hour ? "at-night" : "by-day"}
              src={`/site/schools/${hour}${logo}.svg`}
              alt=""
              width={92}
              height={40}
              loading="lazy"
              decoding="async"
            />
          ))}
        </span>
      ) : null}
      <span>{name}</span>
    </span>
  );
}

/** The roles are said out loud because a phone lays the rows out as small blocks, and a browser then forgets
 *  that this is a table. */
function Table({ table: { about, columns, key, rows } }: { table: ScoreTable }) {
  return (
    <table className="sa-table" data-numbers={columns.length - 1} role="table" aria-label={about}>
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((c) => (
            <th key={c} scope="col" role="columnheader">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(({ school, cells }) => (
          <tr key={school.name} role="row">
            <th scope="row" role="rowheader">
              <Name school={school} />
            </th>
            {cells.map((cell, i) => (
              <td key={columns[i + 1]} role="cell" data-label={columns[i + 1]}>
                {i === key ? <b>{cell}</b> : cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Piece({ block, now }: { block: StateBlock; now: number }) {
  if ("p" in block) return <p>{rich(block.p)}</p>;
  if ("fine" in block) return <p className="sa-fine">{rich(block.fine)}</p>;
  if ("table" in block) return <Table table={block.table} />;
  if ("list" in block)
    return (
      <ul>
        {block.list.map((item) => (
          <li key={item}>{rich(item)}</li>
        ))}
      </ul>
    );
  if ("nextDates" in block) return <p>{nextDatesLine(block.nextDates, now)}</p>;
  return (
    <div className="sa-test">
      <TestButton label={block.test} />
    </div>
  );
}

export default function StateArticle({ article: A, now }: { article: Article; now: number }) {
  return (
    <div className="sa" data-state={A.slug}>
      <div className="sa-top" id="top">
        <h1>{A.headline}</h1>
      </div>
      <article className="sa-text" id={ARTICLE_ID}>
        <section>
          <p className="sa-lead">{A.lead}</p>
          {A.opening.map((b, i) => (
            <Piece key={i} block={b} now={now} />
          ))}
        </section>
        {A.sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`}>
            <h2 id={`${s.id}-title`}>{s.title}</h2>
            {s.blocks.map((b, i) => (
              <Piece key={i} block={b} now={now} />
            ))}
          </section>
        ))}
        <footer className="sa-end">
          <p>
            The numbers come from{" "}
            {A.sources.map(([label, url], i) => (
              <Fragment key={url}>
                {i === 0 ? "" : i === A.sources.length - 1 ? " and " : ", "}
                <a href={url} rel="noopener">
                  {label}
                </a>
              </Fragment>
            ))}
            . Checked in {A.checked}.
          </p>
          <OtherStates here={A.slug} />
        </footer>
      </article>
    </div>
  );
}
