// The names a licence asks us to give, in one small paragraph at the end of the Terms (founder, 2026-12-27: the
// picture credits page is gone). Public domain sources ask for nothing, so they are left out. The surveys' own
// lines are in src/lib/places/credits.ts.
import { CC_BY, PLACE_CREDITS, SURVEYS, type Survey } from "@/lib/places/credits";
import { PLACE_NAMES } from "@/lib/places/today";

const used = new Set(
  PLACE_NAMES.flatMap((n) => [PLACE_CREDITS[n].survey, ...(PLACE_CREDITS[n].also ?? [])])
);
/** The surveys a place is made from that must be named. */
export const NEEDED: Survey[] = (Object.keys(SURVEYS) as (keyof typeof SURVEYS)[])
  .filter((k) => used.has(k) && SURVEYS[k].terms !== "Public domain")
  .map((k) => SURVEYS[k]);

const LAPTOP =
  "https://sketchfab.com/3d-models/macbook-pro-m3-16-inch-2024-8e34fc2b303144f78490007d91ff57c4";

export default function NeededCredits() {
  return (
    <p className="lg-credits">
      Credits. Land in the portal&apos;s scenery:{" "}
      {NEEDED.map((v) => (
        <span key={v.by}>
          <a href={v.href}>{v.by}</a>
          {v.licence ? (
            <>
              , <a href={v.licence}>{v.terms}</a>
            </>
          ) : null}
          {v.changed ? `, ${v.changed.charAt(0).toLowerCase()}${v.changed.slice(1)}` : null}
          {"; "}
        </span>
      ))}
      reshaped by us in places. The laptop on the page for tutors:{" "}
      <a href={LAPTOP}>&ldquo;MacBook Pro M3 16 inch 2024&rdquo;</a> by jackbaeten,{" "}
      <a href={CC_BY}>CC BY 4.0</a>, recolored and rendered as a still picture.
    </p>
  );
}
