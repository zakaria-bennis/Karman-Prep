// South Carolina's page (/sat-scores/south-carolina): the flooded forest at Congaree, its national park. The
// visitor drifts between the cypresses as they read, past a great egret by day and among the fireflies by night,
// and comes out at the forest's edge into Karman's own valley, where the free practice test is. Facts and words:
// lib/marketing/search/states/south-carolina.ts. The scene: lib/states/south-carolina.
import { CAROLINA as F, CAROLINA_PAGE as W } from "@/lib/marketing/search/states/south-carolina";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import { CarolinaPays, CarolinaSchools, CarolinaScore } from "./CarolinaPays";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";

export default function SouthCarolina() {
  return (
    <div className="st st-carolina">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <CarolinaScore />
      </Opening>

      <Part id="st-pays">
        <div className="sp-say">
          <h2 id="st-pays">{W.pays.headline}</h2>
          <p>{W.pays.text}</p>
        </div>
        <CarolinaPays />
        <p className="sp-source">{W.pays.note}</p>
      </Part>

      <Part id="st-asks">
        <div className="sp-say">
          <h2 id="st-asks">{W.asks.headline}</h2>
          <p>{W.asks.text}</p>
        </div>
        <div className="sp-glass st-table sc-table">
          <table>
            <thead>
              <tr>
                <td />
                {W.asks.head.slice(1).map((name) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {W.asks.rows.map(([what, ...cells]) => (
                <tr key={what}>
                  <th scope="row">{what}</th>
                  {cells.map((cell, i) => (
                    <td key={W.asks.head[i + 1]}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Part>

      <Part id="st-colleges">
        <div className="sp-say">
          <h2 id="st-colleges">{W.colleges.headline}</h2>
          <p>{W.colleges.text}</p>
        </div>
        <CarolinaSchools label="st-colleges" />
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
