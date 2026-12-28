// The college scores page (/sat-scores-for-colleges): the list to put a score into, then the free test for a
// student with no score yet, with the pages about one state and other countries small at its side. Words: lib/marketing/search/college-scores.ts.
import { COLLEGE_SCORES as W } from "@/lib/marketing/search/college-scores";
import { STATES, statePath } from "@/lib/marketing/search/states";
import { ROUTES } from "@/components/site/routes";
import CollegeList from "./CollegeList";
import { Opening, Part, TestButton } from "./pieces";

export default function CollegeScores() {
  return (
    <>
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.text}</p>
        <CollegeList />
      </Opening>

      <Part id="spc-test">
        <div className="spc-end">
          <div className="sp-end">
            <h2 id="spc-test">{W.test.headline}</h2>
            <p>{W.test.text}</p>
            <TestButton label={W.button} />
          </div>
          <nav className="spc-more" aria-label={W.more}>
            {STATES.map(({ facts }) => (
              <a key={facts.slug} href={statePath(facts.slug)}>
                {W.states} {facts.name}
              </a>
            ))}
            <a href={ROUTES.satPrep}>{W.abroad}</a>
          </nav>
        </div>
        <p className="spc-from">
          {W.source[0]}{" "}
          <a href={W.sourceAt} rel="noopener">
            {W.source[1]}
          </a>
        </p>
      </Part>
    </>
  );
}
