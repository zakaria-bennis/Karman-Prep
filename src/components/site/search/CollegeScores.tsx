// The college scores page (/sat-scores-for-colleges): the list to put a score into, how to read it, and the
// free test for a student with no score yet. Words: lib/marketing/search/college-scores.ts.
import { COLLEGE_SCORES as W } from "@/lib/marketing/search/college-scores";
import { STATES, statePath } from "@/lib/marketing/search/states";
import { ROUTES } from "@/components/site/routes";
import CollegeList from "./CollegeList";
import { Answers, Opening, Part, Source, TestButton } from "./pieces";

export default function CollegeScores() {
  return (
    <>
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.text}</p>
        <CollegeList />
      </Opening>

      <Part id="spc-read">
        <h2 id="spc-read">{W.read.headline}</h2>
        <Answers items={W.read.items} />
        <Source text="" link={W.sourceLink} />
        {STATES.map(({ facts }) => (
          <a key={facts.slug} className="sp-source" href={statePath(facts.slug)}>
            {W.states} {facts.name}
          </a>
        ))}
        <a className="sp-source" href={ROUTES.satPrep}>
          {W.abroad}
        </a>
      </Part>

      <Part id="spc-test">
        <div className="sp-end">
          <h2 id="spc-test">{W.test.headline}</h2>
          <p>{W.test.text}</p>
          <TestButton label={W.button} />
        </div>
      </Part>
    </>
  );
}
