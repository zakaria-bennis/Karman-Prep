// The free practice test page (founder, 2026-12-24: option B). 1: one hard question to answer on the page.
// 2: the test's four modules and their times. 3: a sample of the score report. 4: what to know before
// starting. Every button leads to a free account and then the choice of test (paths.ts). Words:
// lib/marketing/free-test-copy.ts. Styles: free-test.css.
import { Arrow } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { FREE_TEST as W } from "@/lib/marketing/free-test-copy";
import { TEST_MODULES } from "@/lib/free-test/facts";
import { FIRST_TEST, FREE_TEST_SIGN_UP } from "./paths";
import TryQuestion from "./TryQuestion";

/** The same words signed in or out; only where it leads differs (SitePage's boot script picks one). */
const Go = () => (
  <div className="fpt-go">
    {(
      [
        ["when-out", FREE_TEST_SIGN_UP],
        ["when-in", FIRST_TEST],
      ] as const
    ).map(([when, href]) => (
      <a className={`btn ${when}`} href={href} key={when} data-track="free-test-start">
        <span className="lb">{W.button}</span>
        <span className="go">
          <Arrow />
        </span>
      </a>
    ))}
  </div>
);

/** Module 2 forks: a harder one or an easier one. */
const Fork = () => (
  <svg
    className="fork"
    viewBox="0 0 160 44"
    role="img"
    aria-label={`${W.parts.harder} / ${W.parts.easier}`}
  >
    <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M2 22H30C52 22 46 8 74 8" />
      <path d="M30 22C52 22 46 36 74 36" />
    </g>
    <text x="82" y="13">
      {W.parts.harder}
    </text>
    <text x="82" y="41">
      {W.parts.easier}
    </text>
  </svg>
);

function Modules({ section }: { section: "reading" | "math" }) {
  return (
    <div className="ftp-sec">
      <h3>{W.parts.sections[section]}</h3>
      <div className="ftp-row">
        {TEST_MODULES.filter((m) => m.section === section).map((m) => (
          <div className="ftp-m" key={m.key}>
            <b>
              {W.parts.module} {m.number}
            </b>
            {m.number === 2 ? <Fork /> : null}
            <p>
              <span className="ftp-n">
                {m.minutes} {W.parts.minutes}
              </span>
              <span>
                {m.questions} {W.parts.questions}
              </span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Made up, and labelled so. The counts add up to the 90 scored questions of the real report. */
const SAMPLE = {
  total: 1280,
  sections: [
    [
      "reading",
      650,
      [
        ["Information and Ideas", 10, 13],
        ["Craft and Structure", 11, 14],
        ["Expression of Ideas", 8, 10],
        ["Standard English", 10, 13],
      ],
    ],
    [
      "math",
      630,
      [
        ["Algebra", 11, 13],
        ["Advanced Math", 9, 14],
        ["Data Analysis", 4, 6],
        ["Geometry", 6, 7],
      ],
    ],
  ] as ["reading" | "math", number, [string, number, number][]][],
  fix: [
    ["Quadratic graphs", 40, 3],
    ["Contrast transitions", 30, 2],
    ["Percentages", 20, 2],
  ] as [string, number, number][],
};

function Report() {
  return (
    <figure className="fpt-glass ftr">
      <figcaption>
        <span className="ftr-total">{SAMPLE.total}</span>
        <span>{W.report.label}</span>
      </figcaption>
      <div className="ftr-two">
        {SAMPLE.sections.map(([section, score, parts]) => (
          <div className="ftr-sec" key={section}>
            <p className="ftr-h">
              <span>{W.parts.sections[section]}</span>
              <b>{score}</b>
            </p>
            <ul>
              {parts.map(([name, right, all]) => (
                <li key={name}>
                  <span>{name}</span>
                  <span>{W.report.of(right, all)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="ftr-fixh">{W.report.fix}</p>
      <ul className="ftr-fix">
        {SAMPLE.fix.map(([name, points, missed]) => (
          <li key={name}>
            {name}
            <span>{W.report.missed(points, missed)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export default function FreeTestSections() {
  return (
    <>
      <section className="pg-hero fpt" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="fpt-open">
          <h1>
            {W.headline.map((line) => (
              <span key={line}>{line} </span>
            ))}
          </h1>
          <TryQuestion />
          <Go />
        </div>
      </section>

      <section className="sect pg-sect fpt" aria-labelledby="ft-parts">
        <div className="mist" aria-hidden="true" />
        <div className="fpt-in rv">
          <div className="fpt-say">
            <h2 id="ft-parts">{W.parts.headline}</h2>
            <p>{W.parts.text}</p>
          </div>
          <div className="fpt-glass ftp">
            <Modules section="reading" />
            <p className="ftp-rest">{W.parts.rest}</p>
            <Modules section="math" />
          </div>
        </div>
      </section>

      <section className="sect pg-sect fpt" aria-labelledby="ft-report">
        <div className="mist" aria-hidden="true" />
        <div className="fpt-in fpt-side rv">
          <div className="fpt-say">
            <h2 id="ft-report">{W.report.headline}</h2>
            <p>{W.report.text}</p>
            <Go />
            <a className="fpt-link" href={ROUTES.collegeScores}>
              {W.report.colleges}
            </a>
          </div>
          <Report />
        </div>
      </section>

      <section className="sect pg-sect fpt" aria-labelledby="ft-know">
        <div className="mist" aria-hidden="true" />
        <div className="fpt-in rv">
          <h2 id="ft-know">{W.know.headline}</h2>
          <dl className="fpt-glass ftk">
            {W.know.items.map(([q, a]) => (
              <div key={q}>
                <dt>{q}</dt>
                <dd>{a}</dd>
              </div>
            ))}
          </dl>
          <Go />
        </div>
      </section>
    </>
  );
}
