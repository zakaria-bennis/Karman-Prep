// Texas's page (/sat-scores/texas): Enchanted Rock, the granite dome in the Hill Country. The visitor starts among
// the bluebonnets at its foot and climbs as they read; over the top is Karman's own valley, where the free
// practice test is. Facts and words: lib/marketing/search/states/texas.ts. The scene: lib/states/texas.
import { TEXAS as F, TEXAS_PAGE as W } from "@/lib/marketing/search/states/texas";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";
import { TexasAward, TexasDoors, TexasScore } from "./TexasDoors";

export default function Texas() {
  return (
    <div className="st st-texas">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <TexasScore />
      </Opening>

      <Part id="st-doors">
        <div className="sp-say">
          <h2 id="st-doors">{W.doors.headline}</h2>
          <p>{W.doors.text}</p>
        </div>
        <TexasDoors label="st-doors" />
      </Part>

      <Part id="st-award">
        <div className="sp-say">
          <h2 id="st-award">{W.award.headline}</h2>
          <p>{W.award.text}</p>
        </div>
        <TexasAward />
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
