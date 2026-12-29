// The countries and states Karman works in, on a globe and in a list (/sat-prep), and how a family studies with us
// from abroad. Words: lib/marketing/search/countries/words.ts.
import { COUNTRIES, pathOf } from "@/lib/marketing/search/countries";
import { HUB as W, WORDS } from "@/lib/marketing/search/countries/words";
import { STATE_DOORS } from "@/lib/marketing/search/states/doors";
import { DISTRICT_DOORS, DISTRICTS } from "@/lib/marketing/search/states/districts";
import HoloGlobe from "./HoloGlobe";
import { Answers, Opening, Part, TestButton } from "./pieces";

export default function CountryHub() {
  const start = WORDS.en.start;
  return (
    <>
      <Opening>
        <HoloGlobe
          label={W.globe}
          unlisted={DISTRICT_DOORS}
          line={DISTRICTS}
          groups={[
            {
              title: W.countries,
              doors: COUNTRIES.map((c) => ({
                slug: c.slug,
                name: c.name,
                text: c.door,
                href: pathOf(c),
              })),
            },
            { title: W.states, doors: STATE_DOORS },
          ]}
        >
          <h1>{W.headline}</h1>
          <p className="sp-lede">{W.lede}</p>
        </HoloGlobe>
      </Opening>

      <Part id="spw-abroad">
        <h2 id="spw-abroad">{W.abroad.headline}</h2>
        <Answers items={W.abroad.items} />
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
