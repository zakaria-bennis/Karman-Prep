// Louisiana's page (/sat-scores/louisiana): a flight over the marsh at the edge of the Gulf, beside a line of brown
// pelicans, the state bird. At its end the visitor climbs through the morning mist, and Karman's own valley is
// there, with the free practice test.
// Facts and words: lib/marketing/search/states/louisiana.ts. The scene: lib/states/louisiana.
import { LOUISIANA as F, LOUISIANA_PAGE as W } from "@/lib/marketing/search/states/louisiana";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import { LouisianaLate, LouisianaOwn, LouisianaScore, LouisianaTops } from "./LouisianaTops";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";

export default function Louisiana() {
  return (
    <div className="st st-louisiana">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <LouisianaScore />
      </Opening>

      <Part id="st-pays">
        <div className="sp-say">
          <h2 id="st-pays">{W.pays.headline}</h2>
          <p>{W.pays.text}</p>
        </div>
        <LouisianaTops />
      </Part>

      <Part id="st-late">
        <div className="sp-say">
          <h2 id="st-late">{W.late.headline}</h2>
          <p>{W.late.text}</p>
        </div>
        <LouisianaLate label="st-late" />
      </Part>

      <Part id="st-own">
        <div className="sp-say">
          <h2 id="st-own">{W.own.headline}</h2>
          <p>{W.own.text}</p>
        </div>
        <LouisianaOwn label="st-own" />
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
