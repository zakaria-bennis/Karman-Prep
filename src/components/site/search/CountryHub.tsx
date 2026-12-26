// The list of country pages (/sat-prep), and what is the same in all of them. Words:
// lib/marketing/search/countries/words.ts.
import { Arrow } from "@/components/site/parts";
import { COUNTRIES, pathOf } from "@/lib/marketing/search/countries";
import { HUB as W, WORDS } from "@/lib/marketing/search/countries/words";
import { Answers, Opening, Part, TestButton } from "./pieces";

export default function CountryHub() {
  const start = WORDS.en.start;
  return (
    <>
      <Opening>
        <h1>{W.headline}</h1>
        <p className="sp-lede">{W.lede}</p>
        <ul className="spw-list">
          {COUNTRIES.map((c) => (
            <li key={c.slug}>
              <a className="sp-glass" href={pathOf(c)}>
                <b>
                  {c.name}
                  <Arrow />
                </b>
                <span>{c.door}</span>
              </a>
            </li>
          ))}
        </ul>
      </Opening>

      <Part id="spw-same">
        <h2 id="spw-same">{W.same.headline}</h2>
        <Answers items={W.same.items} />
      </Part>

      <Part id="spw-start">
        <div className="sp-end">
          <h2 id="spw-start">{start.headline}</h2>
          <p>{start.text}</p>
          <TestButton label={WORDS.en.test} />
        </div>
      </Part>
    </>
  );
}
