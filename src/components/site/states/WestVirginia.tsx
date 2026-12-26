// West Virginia's page (/sat-scores/west-virginia): Blackwater Falls, where the river runs as dark as tea. The
// visitor climbs beside the water as they read, past a cardinal on the rhododendron, and over the top is Karman's
// own valley, where the free practice test is. Facts and words: lib/marketing/search/states/west-virginia.ts. The
// scene: lib/states/west-virginia.
import {
  WEST_VIRGINIA as F,
  WEST_VIRGINIA_PAGE as W,
} from "@/lib/marketing/search/states/west-virginia";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";
import { WestVirginiaBill, WestVirginiaOpens, WestVirginiaScore } from "./WestVirginiaBill";

export default function WestVirginia() {
  return (
    <div className="st st-west">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <WestVirginiaScore />
      </Opening>

      <Part id="st-pays">
        <div className="sp-say">
          <h2 id="st-pays">{W.pays.headline}</h2>
          <p>{W.pays.text}</p>
        </div>
        <WestVirginiaBill />
      </Part>

      <Part id="st-opens">
        <div className="sp-say">
          <h2 id="st-opens">{W.opens.headline}</h2>
          <p>{W.opens.text}</p>
        </div>
        <WestVirginiaOpens label="st-opens" />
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
