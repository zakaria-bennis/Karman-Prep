// Kentucky's page (/sat-scores/kentucky): a horse pasture in the Bluegrass. The visitor walks the fence line as
// they read, past a mare and her foal, and the last gate opens onto Karman's own valley, where the free practice
// test is. Facts and words: lib/marketing/search/states/kentucky.ts. The scene: lib/states/kentucky.
import { KENTUCKY as F, KENTUCKY_PAGE as W } from "@/lib/marketing/search/states/kentucky";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import { KentuckyAccount, KentuckyCampus, KentuckyRuler, KentuckyScore } from "./KentuckyRuler";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";

export default function Kentucky() {
  return (
    <div className="st st-kentucky">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <KentuckyScore />
      </Opening>

      <Part id="st-ruler">
        <div className="sp-say">
          <h2 id="st-ruler">{W.ruler.headline}</h2>
          <p>{W.ruler.text}</p>
        </div>
        <KentuckyRuler label="st-ruler" />
      </Part>

      <Part id="st-account">
        <div className="sp-say">
          <h2 id="st-account">{W.account.headline}</h2>
          <p>{W.account.text}</p>
        </div>
        <KentuckyAccount />
      </Part>

      <Part id="st-campus">
        <div className="sp-say">
          <h2 id="st-campus">{W.campus.headline}</h2>
          <p>{W.campus.text}</p>
        </div>
        <KentuckyCampus label="st-campus" />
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
