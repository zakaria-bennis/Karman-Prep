// Georgia's page (/sat-scores/georgia): a peach orchard on red clay. It is in bloom at the top, and by the end of
// the page the peaches are ripe; over the last rise is Karman's own valley, where the free practice test is.
// Facts and words: lib/marketing/search/states/georgia.ts. The scene: lib/states/georgia.
import { GEORGIA as F, GEORGIA_PAGE as W } from "@/lib/marketing/search/states/georgia";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import { GeorgiaAsks, GeorgiaIndex, GeorgiaScore } from "./GeorgiaIndex";
import { StateColleges } from "./StateScore";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";

export default function Georgia() {
  return (
    <div className="st st-georgia">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <GeorgiaScore />
      </Opening>

      <Part id="st-index">
        <div className="sp-say">
          <h2 id="st-index">{W.index.headline}</h2>
          <p>{W.index.text}</p>
        </div>
        <GeorgiaIndex />
      </Part>

      <Part id="st-asks">
        <div className="sp-say">
          <h2 id="st-asks">{W.asks.headline}</h2>
          <p>{W.asks.text}</p>
        </div>
        <GeorgiaAsks label="st-asks" />
      </Part>

      <Part id="st-colleges">
        <div className="sp-say">
          <h2 id="st-colleges">{W.colleges.headline}</h2>
          <p>{W.colleges.text}</p>
        </div>
        <StateColleges slug={F.slug} colleges={F.colleges} words={W.colleges} label="st-colleges" />
        <p className="sp-source">{W.colleges.note}</p>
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
