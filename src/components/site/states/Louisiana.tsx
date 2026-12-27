// Louisiana's page (/sat-scores/louisiana): the marsh behind Grand Isle, at the end of Highway 1. The visitor
// goes out along a fishing pier as they read, past a brown pelican and a shrimp boat, to the open Gulf; over the
// water is Karman's own valley, where the free practice test is. The page opens with the date that matters most
// here: the last SAT that counts in full. Facts and words: lib/marketing/search/states/louisiana.ts. The scene:
// lib/states/louisiana.
import { LOUISIANA as F, LOUISIANA_PAGE as W } from "@/lib/marketing/search/states/louisiana";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import { LouisianaAdds, LouisianaScore, LouisianaSteps } from "./LouisianaSteps";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";

export default function Louisiana() {
  return (
    <div className="st st-louisiana">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <p className="la-clock">{W.clock}</p>
        <LouisianaScore />
      </Opening>

      <Part id="st-steps">
        <div className="sp-say">
          <h2 id="st-steps">{W.steps.headline}</h2>
          <p>{W.steps.text}</p>
        </div>
        <LouisianaSteps label="st-steps" />
      </Part>

      <Part id="st-adds">
        <div className="sp-say">
          <h2 id="st-adds">{W.adds.headline}</h2>
          <p>{W.adds.text}</p>
        </div>
        <LouisianaAdds label="st-adds" />
      </Part>

      <Part id="st-rules">
        <h2 id="st-rules">{W.rules.headline}</h2>
        <Answers items={W.rules.items} />
        <p className="sp-source">
          {W.sources}{" "}
          {F.sources.map(([label, url]) => (
            <a key={url} href={url} rel="noopener">
              {label}
            </a>
          ))}
        </p>
        <OtherStates here={F.slug} />
      </Part>

      <div id={RISE_ID} className="st-rise" />

      <Part id="st-start">
        <div className="sp-end">
          <h2 id="st-start">{W.end.headline}</h2>
          <p>{W.end.text}</p>
          <TestButton label={W.end.button} />
        </div>
      </Part>
    </div>
  );
}
