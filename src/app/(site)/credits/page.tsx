// Picture credits: where the places behind the portal come from, and the few pictures on the website whose
// makers ask to be named. The places' own lines are in src/lib/places/credits.ts, which grows with them.
import SitePage from "@/components/site/SitePage";
import LegalFrame, { type LegalPart } from "@/components/site/company/LegalFrame";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { ROUTES } from "@/components/site/routes";
import { CC_BY, PLACE_CREDITS, SURVEYS, type Survey } from "@/lib/places/credits";
import { PLACE_NAMES } from "@/lib/places/today";

export const metadata = pageMeta(
  ROUTES.credits,
  "Picture credits | Karman Prep",
  "Where the landscapes in Karman's portal come from, and who made the pictures on the website."
);

const CONTENTS: LegalPart[] = [
  { id: "places", title: "The places" },
  { id: "land", title: "The land" },
  { id: "scans", title: "Rocks, plants and skies" },
  { id: "website", title: "The website" },
];

const places = PLACE_NAMES.map((n) => PLACE_CREDITS[n]);
const surveys: [string, Survey][] = Object.entries(SURVEYS).filter(([k]) =>
  places.some((p) => p.survey === k || p.also?.some((other) => other === k))
);

export default function CreditsPage() {
  return (
    <SitePage kind="lit" next="credits" className={`${litFonts} rl-legal`}>
      <LegalFrame
        title="Picture credits"
        intro={
          <p>
            Most of the landscapes in the portal are real places, drawn from public surveys. We
            reshaped some of the land, so none of them is a map.
          </p>
        }
        contents={CONTENTS}
      >
        <section id="places">
          <h2>The places</h2>
          <dl>
            {places.map((p) => (
              <div key={p.name}>
                <dt>{p.name}</dt>
                <dd>{p.where}.</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="land">
          <h2>The land</h2>
          <ul>
            {surveys.map(([k, v]) => (
              <li key={k}>
                <span>
                  {v.land}: <a href={v.href}>{v.by}</a>.{" "}
                  {v.licence ? <a href={v.licence}>{v.terms}</a> : v.terms}.
                  {v.changed && ` ${v.changed}.`}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section id="scans">
          <h2>Rocks, plants and skies</h2>
          <p>
            These are scans and photographs from <a href="https://polyhaven.com">Poly Haven</a> and{" "}
            <a href="https://ambientcg.com">ambientCG</a>, who give them to everyone for free. Some
            of the ice and the moving water are real photographs and films from{" "}
            <a href="https://www.pexels.com">Pexels</a>, laid over shapes of our own; the open sea
            is film all the way to the horizon. The stars stand where they really do, from the{" "}
            <a href="https://www.cosmos.esa.int/web/hipparcos">Hipparcos Catalogue</a> of the
            European Space Agency.
          </p>
        </section>

        <section id="website">
          <h2>The website</h2>
          <p>
            The laptop on the For tutors page is{" "}
            <a href="https://sketchfab.com/3d-models/macbook-pro-m3-16-inch-2024-8e34fc2b303144f78490007d91ff57c4">
              &ldquo;MacBook Pro M3 16 inch 2024&rdquo;
            </a>{" "}
            by jackbaeten, licensed under <a href={CC_BY}>CC BY 4.0</a>, recolored and rendered as a
            still picture.
          </p>
        </section>
      </LegalFrame>
    </SitePage>
  );
}
