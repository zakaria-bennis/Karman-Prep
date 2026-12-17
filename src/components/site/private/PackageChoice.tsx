"use client";

// Choosing a private package (founder, 2026-11-28: "a page with both the 10-hour and 20-hour options,
// pick one", and two ways on from there). One frosted sheet on the landscape, the checkout's glass:
// both packages side by side as two choices, the main way on (a free placement call, the plan going
// along to the call form) and under it the quieter one, buying the chosen package now. Buying needs an
// account first: /checkout/start sends a visitor without one through Get started and back, then on to
// our own payment page, where the mobile number the tutor calls is asked.
// Words: site-copy.ts section 34. Numbers: facts.ts. Styles: styles/pick.css.
import { useState } from "react";
import { Arrow } from "@/components/site/parts";

export interface PackageOption {
  id: "private-10" | "private-20";
  name: string;
  price: string;
  each: string;
  sessions: string;
  promise: string;
  /** "Save $495", on the larger package. */
  badge?: string;
}

export interface PackageWords {
  headline: string;
  back: string;
  pick: string;
  per: string;
  call: string;
  callNote: string;
  buy: string;
  buyNote: string;
}

export default function PackageChoice({
  options,
  first,
  w,
  backHref,
  callHref,
  buyHref,
}: {
  options: PackageOption[];
  /** The package chosen when the page opens. */
  first: PackageOption["id"];
  w: PackageWords;
  backHref: string;
  /** The free call and the purchase, with "{id}" where the chosen package's id goes. */
  callHref: string;
  buyHref: string;
}) {
  const [picked, setPicked] = useState(first);
  const chosen = options.find((o) => o.id === picked) ?? options[0];
  return (
    <div className="gq-card pk">
      <a className="co-back" href={backHref}>
        {w.back}
      </a>
      <h1 id="pk-h">{w.headline}</h1>
      <fieldset className="pk-set">
        <legend className="sr-only">{w.pick}</legend>
        {options.map((o) => (
          <label key={o.id} className="pk-opt" data-plan={o.id}>
            <input
              type="radio"
              name="package"
              value={o.id}
              checked={picked === o.id}
              onChange={() => setPicked(o.id)}
            />
            <span className="pk-top">
              <b className="pk-name">{o.name}</b>
              {o.badge ? <em className="pk-badge">{o.badge}</em> : null}
              <i className="pk-dot" aria-hidden="true" />
            </span>
            <span className="pk-price num">{o.price}</span>
            <span className="pk-each">
              {o.each} {w.per}
            </span>
            <span className="pk-line">{o.sessions}</span>
            <span className="pk-line">{o.promise}</span>
          </label>
        ))}
      </fieldset>
      <div className="pk-ways">
        <a className="btn pk-call" href={callHref.replace("{id}", chosen.id)}>
          <span className="lb">{w.call}</span>
          <span className="go">
            <Arrow />
          </span>
        </a>
        <p className="pk-note">{w.callNote}</p>
        <a className="pk-buy" href={buyHref.replace("{id}", chosen.id)}>
          {w.buy.replace("{plan}", chosen.name)}
          <Arrow />
        </a>
        <p className="pk-note">{w.buyNote}</p>
      </div>
    </div>
  );
}
