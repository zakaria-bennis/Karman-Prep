// A country page (/sat-prep/<country>, and its other language). 1: a score against real programs, those at
// home first; where the way in at home is not every student's (Turkey), the page asks whose it is before that;
// where students travel to take the test (China), the centers they travel to come before that, one test day at a
// time, in place of the table of days further down; where the SAT is first a test for universities abroad (South
// Korea), the page asks where the score is going before that. Where the country has one, the test day that misses
// the visitor's own exams comes next (the United Kingdom).
// 2: what universities there do with it. 3: what it is worth in scholarships. 4: from the
// visitor's own school system to the SAT, or how a score reaches the universities at home. 5: taking it
// there: each test day against the national exams, centers, paying, ID. 6: questions, and the free practice
// test. Facts and words: lib/marketing/search/countries.
import { languagesOf } from "@/lib/marketing/search/countries";
import { guideAt, guidePath } from "@/lib/marketing/search/guides";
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
import ByRoute from "./ByRoute";
import { Answers, LanguageSwitch, Opening, Part, Rules, TestButton } from "./pieces";
import ExamPlan from "./ExamPlan";
import Programs from "./Programs";
import ScoreGoes from "./ScoreGoes";
import Trip from "./Trip";
import Worth from "./Worth";

export default function CountrySections({
  country,
  lang,
  today,
}: {
  country: Country;
  lang: Lang;
  today: string;
}) {
  const page = country[lang] ?? country.en;
  const W = WORDS[lang];
  const tests = testsFrom(today);
  const guide = guideAt(country.slug, lang);
  const { taking, use } = page;
  const trip = country.trip && page.trip ? { lists: country.trip, words: page.trip } : null;
  const by = W.registerBy((lang !== "en" && country.cityIn) || country.city);
  const hasDate = (t: SatTest) =>
    !country.without?.includes(t.day) && stageOf(t, today) !== "closed";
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
        <LanguageSwitch lang={lang} at={languagesOf(country)} />
        <h1>{page.headline}</h1>
        <p className="sp-lede">{page.lede}</p>
        {page.plan ? (
          <a className="sp-glass spw-other spx-door" href="#spw-plan">
            {page.plan.door}
          </a>
        ) : null}
        {trip ? (
          <Trip
            {...trip}
            days={tests.map((t) => ({
              day: t.day,
              name: dayIn(lang, t.day),
              closes: closes(t),
              clash: taking.clash[t.day],
              read: Object.fromEntries(
                Object.entries(trip.lists[t.day]).map(([place, list]) => [
                  place,
                  dayIn(lang, list.read),
                ])
              ),
            }))}
            labels={{ by, clash: W.clash, find: W.find, test: W.test, comma: W.comma }}
            best={today <= taking.best.until ? taking.best.text : null}
          />
        ) : null}
        {page.goes ? <ScoreGoes lang={lang} goes={page.goes} today={today} /> : null}
        {page.who ? (
          <ByRoute slug={country.slug} lang={lang} who={page.who} home={page.home} today={today} />
        ) : (
          <Programs slug={country.slug} lang={lang} home={page.home} today={today} />
        )}
        {guide ? (
          <a className="sp-glass spw-other" href={guidePath(country.slug, lang)}>
            {guide.door}
          </a>
        ) : null}
      </Opening>

      {page.plan ? (
        <Part id="spw-plan" lang={lang}>
          <div className="sp-say">
            <h2 id="spw-plan">{page.plan.headline}</h2>
            <p>{page.plan.text}</p>
          </div>
          <ExamPlan slug={country.slug} plan={page.plan} zone={country.zone} today={today} />
        </Part>
      ) : null}

      {use ? (
        <Part id="spw-use" lang={lang}>
          <h2 id="spw-use">{use.headline}</h2>
          <Rules list={use.list} today={today} />
          {use.ask ? <p className="sp-source">{use.ask}</p> : null}
        </Part>
      ) : null}

      <Part id="spw-worth" lang={lang}>
        <div className="sp-say">
          <h2 id="spw-worth">{W.worth}</h2>
          <p>{W.worthText}</p>
        </div>
        <Worth lang={lang} />
        {/* where no official page ties money to a score, the two tables stand alone */}
        {page.money.length ? (
          <>
            <h3 className="spw-more">{W.money}</h3>
            <Rules list={page.money} today={today} />
          </>
        ) : null}
      </Part>

      <Part id="spw-school" lang={lang}>
        <h2 id="spw-school">{page.school.headline}</h2>
        <Answers items={page.school.items} />
      </Part>

      <Part id="spw-taking" lang={lang}>
        <h2 id="spw-taking">{taking.headline}</h2>
        {/* where the page opens with the centers by test day, the days are there */}
        {tests.length && !trip ? (
          <div className="sp-glass spw-when">
            <table>
              <thead>
                <tr>
                  <th scope="col">{W.testDay}</th>
                  <th scope="col">{W.clash}</th>
                  <th scope="col">{by}</th>
                </tr>
              </thead>
              <tbody>
                {tests.map((t) => (
                  <tr key={t.day}>
                    <th scope="row">{dayIn(lang, t.day)}</th>
                    <td>{taking.clash[t.day]}</td>
                    {/* on a phone the label stands before the date, so it goes when there is none */}
                    <td data-label={hasDate(t) ? by : undefined}>{closes(t)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {today <= taking.best.until ? <p>{taking.best.text}</p> : null}
          </div>
        ) : null}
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
          <div className="sp-glass">
            <h3>{W.cost}</h3>
            <p>{W.costText}</p>
            <p>{taking.pay}</p>
            <h3>{W.id}</h3>
            <p>{taking.id}</p>
          </div>
        </div>
        <p className="sp-source">{page.checked ?? W.checked}</p>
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
