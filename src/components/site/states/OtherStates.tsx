// Under a state page's sources: the other states with a page, and the scores at each college. It is how a reader,
// and a search engine, gets from one state to the next.
import { MORE_STATES as W, STATES, statePath } from "@/lib/marketing/search/states";
import { ROUTES } from "../routes";

export default function OtherStates({ here }: { here: string }) {
  return (
    <p className="sp-source">
      {W.states}{" "}
      {STATES.filter(({ facts }) => facts.slug !== here).map(({ facts }) => (
        <a key={facts.slug} href={statePath(facts.slug)} className="whitespace-nowrap">
          {facts.name}
        </a>
      ))}
      <a href={ROUTES.collegeScores}>{W.colleges}</a>
    </p>
  );
}
