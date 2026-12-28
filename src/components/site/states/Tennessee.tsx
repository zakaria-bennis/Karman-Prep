// Tennessee's page (/sat-scores/tennessee): a grassy bald in the Great Smoky Mountains in June, with the flame
// azaleas out and the ridges going off blue below. The visitor walks the trail across it as they read; past its far
// edge the mist clears onto Karman's own valley, where the free practice test is. Facts and words:
// lib/marketing/search/states/tennessee.ts. The scene: lib/states/tennessee.
import { TENNESSEE as F, TENNESSEE_PAGE as W } from "@/lib/marketing/search/states/tennessee";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";
import { TennesseeScore, TennesseeWindows } from "./TennesseeWindows";

export default function Tennessee() {
  return (
    <div className="st st-tennessee">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <TennesseeScore />
      </Opening>

      <Part id="st-windows">
        <div className="sp-say">
          <h2 id="st-windows">{W.windows.headline}</h2>
          <p>{W.windows.text}</p>
        </div>
        <TennesseeWindows label="st-windows" />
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
