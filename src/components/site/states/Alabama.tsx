// Alabama's page (/sat-scores/alabama): the Cahaba lilies, in the shoals of the Cahaba River in Bibb County. The
// visitor starts at the water among the flowers and wades upstream as they read; past the last shoal the river
// opens onto Karman's own valley, where the free practice test is. Facts and words:
// lib/marketing/search/states/alabama.ts. The scene: lib/states/alabama.
import { ALABAMA as F, ALABAMA_PAGE as W } from "@/lib/marketing/search/states/alabama";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import { AlabamaScore, AlabamaTags } from "./AlabamaTags";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";

export default function Alabama() {
  return (
    <div className="st st-alabama">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <AlabamaScore />
      </Opening>

      <Part id="st-tags">
        <div className="sp-say">
          <h2 id="st-tags">{W.tags.headline}</h2>
          <p>{W.tags.text}</p>
        </div>
        <AlabamaTags label="st-tags" />
      </Part>

      <Part id="st-rules">
        <h2 id="st-rules">{W.rules.headline}</h2>
        <Answers items={W.rules.items} />
      </Part>

      <Part id="st-dates">
        <div className="sp-say">
          <h2 id="st-dates">{W.dates.headline}</h2>
          <p>{W.dates.text}</p>
        </div>
        <div className="al-dates">
          {[W.dates.seniors, W.dates.juniors].map((year) => (
            <section key={year.headline} aria-label={year.headline}>
              <h3>{year.headline}</h3>
              <Answers items={year.items} />
            </section>
          ))}
        </div>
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
