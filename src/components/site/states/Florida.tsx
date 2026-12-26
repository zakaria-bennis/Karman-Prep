// Florida's page (/sat-scores/florida): one of its clear springs. The visitor starts near the sand beside a
// manatee, rises as they read, and comes up through the water into Karman's own valley, where the free practice
// test is. Facts and words: lib/marketing/search/states/florida.ts. The scene: lib/states/florida.
import { FLORIDA as F, FLORIDA_PAGE as W } from "@/lib/marketing/search/states/florida";
import { Answers, Opening, Part, TestButton } from "../search/pieces";
import { StateColleges, StateScore } from "./StateScore";
import OtherStates from "./OtherStates";
import { RISE_ID } from "./StateWorld";

export default function Florida() {
  const [, medallion, academic] = W.money.head;
  return (
    <div className="st st-florida">
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <StateScore slug={F.slug} awards={F.awards} classOf={W.classOf} />
      </Opening>

      <Part id="st-money">
        <div className="sp-say">
          <h2 id="st-money">{W.money.headline}</h2>
          <p>{W.money.text}</p>
        </div>
        <div className="sp-glass st-table">
          <table>
            <thead>
              <tr>
                <td />
                <th scope="col">{medallion}</th>
                <th scope="col">{academic}</th>
              </tr>
            </thead>
            <tbody>
              {W.money.rows.map(([what, one, two]) => (
                <tr key={what}>
                  <th scope="row">{what}</th>
                  <td>{one}</td>
                  <td>{two}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {W.money.example}{" "}
            <a href={W.money.exampleLink[1]} rel="noopener">
              {W.money.exampleLink[0]}
            </a>
          </p>
        </div>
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
