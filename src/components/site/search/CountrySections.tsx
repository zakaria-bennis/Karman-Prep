// A country page (/sat-prep/<country>, and its French version). 1: a score against each university's rule.
// 2: from the visitor's own school system to the SAT. 3: taking it there: centers, cost, ID, and the
// deadlines on that country's clock. 4: questions, and the free practice test. Facts and words:
// lib/marketing/search/countries.
import { pathOf } from "@/lib/marketing/search/countries";
import type { Country, Lang } from "@/lib/marketing/search/countries/types";
import { WORDS } from "@/lib/marketing/search/countries/words";
import {
  CENTER_SEARCH_URL,
  dayIn,
  deadlineIn,
  stageOf,
  testsFrom,
  type SatTest,
} from "@/lib/marketing/search/sat-tests";
import CountryCheck from "./CountryCheck";
import { Answers, Opening, Part, TestButton } from "./pieces";

export default function CountrySections({
  country,
  lang,
  today,
}: {
  country: Country;
  lang: Lang;
  today: string;
}) {
  const page = (lang === "fr" && country.fr) || country.en;
  const W = WORDS[lang];
  const tests = testsFrom(today);
  const { taking } = page;
  const closes = (t: SatTest) => {
    if (country.without?.includes(t.day)) return W.noCenter;
    const stage = stageOf(t, today);
    if (stage === "closed") return W.closed;
    const when = deadlineIn(lang, country.zone, t[stage]);
    return stage === "late" ? W.late(when) : when;
  };
  return (
    <>
      <Opening lang={lang}>
        <h1>{page.headline}</h1>
        <p className="sp-lede">{page.lede}</p>
        <CountryCheck slug={country.slug} lang={lang} use={page.use} today={today} />
        {country.fr ? (
          <a
            className="sp-glass spw-other"
            href={pathOf(country, lang === "fr" ? "en" : "fr")}
            hrefLang={lang === "fr" ? "en" : "fr"}
            lang={lang === "fr" ? "en" : "fr"}
          >
            {W.other}
          </a>
        ) : null}
      </Opening>

      <Part id="spw-school" lang={lang}>
        <h2 id="spw-school">{page.school.headline}</h2>
        <Answers items={page.school.items} />
      </Part>

      <Part id="spw-taking" lang={lang}>
        <h2 id="spw-taking">{taking.headline}</h2>
        <div className="spw-taking">
          <div className="sp-glass spw-where">
            <h3>{W.where}</h3>
            <p>{taking.centers}</p>
            <ul>
              {taking.cities.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <a href={CENTER_SEARCH_URL} rel="noopener">
              {W.find}
            </a>
          </div>
          <div className="sp-glass spw-when">
            {tests.length ? (
              <>
                <h3>{W.deadlines((lang === "fr" && country.cityFr) || country.city)}</h3>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{W.testDay}</th>
                      <th scope="col">{W.registerBy}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tests.map((t) => (
                      <tr key={t.day}>
                        <th scope="row">{dayIn(lang, t.day)}</th>
                        <td>{closes(t)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {taking.dates ? <p>{taking.dates}</p> : null}
              </>
            ) : null}
            <h3>{W.cost}</h3>
            <p>{W.costText}</p>
            <h3>{W.id}</h3>
            <p>{taking.id}</p>
          </div>
        </div>
        <p className="sp-source">{W.checked}</p>
      </Part>

      <Part id="spw-questions" lang={lang}>
        <h2 id="spw-questions">{W.questions}</h2>
        <Answers items={page.questions} />
        <p className="sp-source">
          {page.help.text}{" "}
          <a href={page.help.link[1]} rel="noopener">
            {page.help.link[0]}
          </a>
        </p>
      </Part>

      <Part id="spw-start" lang={lang}>
        <div className="sp-end">
          <h2 id="spw-start">{W.start.headline}</h2>
          <p>{W.start.text}</p>
          <TestButton label={W.test} />
        </div>
      </Part>
    </>
  );
}
