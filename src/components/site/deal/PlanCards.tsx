"use client";

// The plan cards: one switch (self-study or with a tutor), the plans on that side as frosted glass
// cards, each in its own colour, and a link to the guarantee. The cards drop into place. The Pricing
// page and /billing show them under their headline (PricingPage.tsx), and the "Every plan" slide-over
// (EveryPlan.tsx) shows them on their own, with the plan that fits named and a plan the account
// already has in place of its button.
//   Pro and the cohort show their guarantee at the top of the card, beside a shield; a private package's is the
//   last line of its list, as on the Private tutoring page.
//   Pro carries one bar across its top: Monthly, 3 months (picked to begin with) or 12 months,
//   with a highlight that slides. "Recommended" or "Best value", for the term picked, stands beside the
//   plan's name (founder, 2026-12-29). Its price is what the term comes to a month, with what is billed on the line under it.
//   Private 20's saving is a ribbon that is pulled across its corner.
//   The cohort card holds the choice of SAT date (one sliding pill, up to four dates; each cohort ends on
//   one), its two dates on two lines, and the scholarship badge (its room is kept when a cohort has none). Pressing
//   the badge dims the page and opens a small placard about the scholarship; it closes on a click anywhere,
//   its X, or Escape. Tapping the fox in it sets off a small celebration instead.
// Words and numbers arrive as props from pricing-data.ts. Styles: plan-colors.css, plan-cards.css and plan-world.css;
// on a phone also plan-phone.css, which comes with the cards wherever they stand.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Fox } from "@/components/portal/Fox";
import { pickWithArrows } from "@/components/site/arrow-keys";
import { Arrow } from "@/components/site/parts";
import { Confetti } from "@/components/site/private/FoxCheer";
import { compareGenerosity, isPlanId } from "@/lib/plans/catalog";
import { BilledNote } from "./BilledNote";
import type { PriceAward, PricePlan, PriceProps } from "./pricing-data";
import "./plan-phone.css";

function Check() {
  return (
    <svg className="pz-check" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3.2 3.2L13 4.8" />
    </svg>
  );
}

function Shield() {
  return (
    <svg className="pz-shield" viewBox="0 0 20 22" aria-hidden="true">
      <defs>
        <linearGradient id="pz-silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".45" stopColor="#c9d1de" />
          <stop offset=".55" stopColor="#eef2f8" />
          <stop offset="1" stopColor="#9aa6b8" />
        </linearGradient>
        <clipPath id="pz-shield-clip">
          <path d="M10 1l8 3v6.400c0 5-3.400 8.800-8 10.600-4.600-1.800-8-5.600-8-10.600V4z" />
        </clipPath>
      </defs>
      <path
        className="pz-shield-body"
        d="M10 1l8 3v6.400c0 5-3.400 8.800-8 10.600-4.600-1.800-8-5.600-8-10.600V4z"
      />
      <g clipPath="url(#pz-shield-clip)">
        <path className="pz-shield-glint" d="M6 -2h4L4 24H0z" />
      </g>
    </svg>
  );
}

function Medal() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M6 1.5h8l-2.2 6H8.2z" opacity=".55" />
      <circle cx="10" cy="12.5" r="5.5" />
      <path
        d="M10 9.6l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.400 2-.3z"
        className="pz-star"
      />
    </svg>
  );
}

/** The fox's head with the medal hanging under its chin. Tapping it sets off a little party. */
function FoxWithMedal() {
  const [party, setParty] = useState(0);
  return (
    <button
      className="pz-foxy"
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      data-party={party ? party % 2 || 2 : undefined}
      onClick={(e) => {
        e.stopPropagation();
        setParty((n) => n + 1);
      }}
    >
      <Confetti key={party} />
      <span className="fxc">
        <Fox size={104} />
      </span>
      <svg className="pz-medal" viewBox="0 0 60 50" aria-hidden="true">
        <path d="M17 0h11l6 20H24z" fill="#2449b8" />
        <path d="M43 0H32l-6 20h10z" fill="#1a37a0" />
        <g className="pz-gold">
          <circle cx="30" cy="32" r="15" fill="#f0c25c" stroke="#b98a1c" strokeWidth="2.5" />
          <path
            d="M30 22.500l3 6 6.600.9-4.800 4.700 1.200 6.600-6-3.100-6 3.100 1.200-6.600-4.800-4.700 6.600-.9z"
            fill="#fff6d8"
          />
        </g>
      </svg>
    </button>
  );
}

/** The scholarship placard: its name, what is paid, and how. */
function AwardCard({ a, onClose }: { a: PriceAward; onClose: () => void }) {
  const x = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    x.current?.focus();
    // Escape closes the placard only (in the "Every plan" card, not the card around it too); Tab stays
    // inside, on the X, the placard's one control (the fox is for a pointer)
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key === "Tab") {
        e.preventDefault();
        x.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  // while it is open the page says so, and a phone puts the light and dark button away (shell-phone.css)
  useEffect(() => {
    const page = x.current?.closest(".ks");
    page?.setAttribute("data-award", "");
    return () => page?.removeAttribute("data-award");
  }, []);
  return (
    <div className="pz-dim" onClick={onClose}>
      <div className="pz-pop" role="dialog" aria-modal="true" aria-labelledby="pz-pop-h">
        <button className="pz-x" type="button" aria-label={a.close} ref={x} onClick={onClose}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
        <h2 id="pz-pop-h">{a.name}</h2>
        <p className="pz-who">{a.sub}</p>
        <div className="pz-parts">
          {a.parts.map((p, i) => (
            <p key={p.amount} style={{ "--i": i } as CSSProperties}>
              <b className="num">{p.amount}</b>
              <span>{p.label}</span>
            </p>
          ))}
        </div>
        <ul className="pz-how">
          {a.how.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
        <div className="pz-fox">
          <FoxWithMedal />
        </div>
      </div>
    </div>
  );
}

export default function PlanCards({
  sides,
  self,
  tutor,
  words,
  links,
  start,
  best,
  satDate,
  owned,
  onPick,
  inSheet = false,
  only,
  onTerm,
}: Omit<PriceProps, "headline"> & {
  /** One plan's card alone, with no switch above it (the free-trial pop-up shows each plan so). */
  only?: string;
  /** Told when a plan's term is picked, by its place in the plan's terms. */
  onTerm?: (plan: string, term: number) => void;
  /** Where to open (/billing): which side, and one plan's term already picked. */
  start?: { side: "self" | "tutor"; plan?: string | null; term?: number };
  /** The plan that fits (the slide-over): named on its card, the one card marked, and its side first. */
  best?: string;
  /** The SAT already picked elsewhere ("2027-08-28"): the class that ends on it is the one chosen. */
  satDate?: string;
  /** A plan the account already has: its card says so in place of its button, and a self-study plan
   *  it already includes (the platform's own order, lib/plans/catalog.ts) says that instead. */
  owned?: string | null;
  /** The page's own way on (the plan-finder: an account first, a private plan's call in its own
   *  pop-up). Left out, each button is a plain link. */
  onPick?: (id: string, href: string) => void;
  /** Drawn in the slide-over: one column, and nothing lifts under the pointer. */
  inSheet?: boolean;
}) {
  const [side, setSide] = useState<"self" | "tutor">(
    start?.side ?? (best && self.some((p) => p.id === best) ? "self" : "tutor")
  );
  const [when, setWhen] = useState(() =>
    Math.max(0, ...tutor.map((p) => p.cohorts?.findIndex((c) => c.satDate === satDate) ?? 0))
  );
  const [term, setTerm] = useState<Record<string, number>>(
    start?.plan ? { [start.plan]: start.term ?? 0 } : {}
  );
  const [pop, setPop] = useState<PriceAward | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const plans = side === "self" ? self : tutor;
  const close = () => {
    setPop(null);
    opener.current?.focus();
  };

  // the plan held, if it is one of these cards; a self-study plan it is more generous than comes with it
  const held = [...self, ...tutor].find((p) => p.id === owned);
  const comesWith = (id: string) =>
    !!held &&
    isPlanId(held.id) &&
    isPlanId(id) &&
    self.some((p) => p.id === id) &&
    compareGenerosity(held.id, id) < 0;

  const card = (p: PricePlan, i: number) => {
    const picked = term[p.id] ?? p.defaultTerm ?? 0;
    const t = p.terms?.[picked];
    const cohort = p.cohorts?.[Math.min(when, p.cohorts.length - 1)];
    // the SAT picked here is not asked again on Reserve
    const href = t?.href ?? (cohort ? `${p.href}?sat=${cohort.id}` : p.href);
    const go = (
      <>
        <span className="lb">{p.cta}</span>
        <span className="go">
          <Arrow />
        </span>
      </>
    );
    return (
      <article
        className="pz-card"
        key={p.id}
        data-plan={p.id}
        data-best={(best ? p.id === best : p.best) || undefined}
        style={{ "--i": i } as CSSProperties}
      >
        {p.ribbon ? (
          <em className="pl-rib">
            <span>{p.ribbon}</span>
          </em>
        ) : null}
        {p.terms ? (
          <div
            className="pz-term"
            role="radiogroup"
            aria-label={p.name}
            onKeyDown={pickWithArrows}
            style={{ "--n": p.terms.length, "--at": picked } as CSSProperties}
          >
            <i aria-hidden="true" />
            {p.terms.map((x, k) => (
              <button
                key={x.label}
                type="button"
                role="radio"
                aria-checked={picked === k}
                // in the free-trial pop-up every one stays a Tab stop: it keeps Tab inside by its
                // first button, which is one of these
                tabIndex={only || picked === k ? 0 : -1}
                onClick={() => {
                  setTerm((m) => ({ ...m, [p.id]: k }));
                  onTerm?.(p.id, k);
                }}
              >
                {x.label}
              </button>
            ))}
          </div>
        ) : null}
        {best === p.id ? <p className="pz-fits">{words.fits}</p> : null}
        {p.award ? (
          // a cohort without the scholarship keeps the badge's room, so the card never jumps
          <div
            className="pz-award-row"
            data-off={cohort?.award ? undefined : ""}
            aria-hidden={cohort?.award ? undefined : true}
          >
            <button
              className="pz-award"
              type="button"
              aria-haspopup="dialog"
              data-off={cohort?.award ? undefined : ""}
              disabled={!cohort?.award}
              onClick={(e) => {
                opener.current = e.currentTarget;
                setPop(p.award ?? null);
              }}
            >
              <Medal />
              <span>
                <b>{p.award.badge}</b>
                <i>{p.award.badgeSub}</i>
              </span>
            </button>
            {/* on a phone the button carries one line of words, and its second line stands beside it */}
            <p className="pz-award-sub">{p.award.badgeSub}</p>
          </div>
        ) : null}
        {p.promise ? (
          <p className="pz-promise">
            <Shield />
            {p.promise}
          </p>
        ) : null}
        <div className="pz-head">
          <h2>{p.name}</h2>
          {/* the span stays while the words in it change, so a new term's are read out */}
          {p.terms ? <span aria-live="polite">{t?.tag ? <em>{t.tag}</em> : null}</span> : null}
        </div>
        {/* the box stays while the price in it is redrawn, so a new term's price is read out */}
        <div aria-live="polite">
          <p className="pz-price" key={t?.label}>
            <b className="num">{t?.price ?? p.price}</b>
            <span>{t?.unit ?? p.unit}</span>
            {(t?.note ?? p.note) ? (
              <small>{t ? <BilledNote t={t} unseen="pz-sr" /> : p.note}</small>
            ) : null}
            {t?.more ? <small>{t.more}</small> : null}
            {/* the trial pop-up, which shows the card alone, says it in its own words; whoever has a plan had theirs */}
            {p.trial && !only && !held ? <small>{p.trial}</small> : null}
          </p>
        </div>
        {p.cohorts && cohort ? (
          <div className="pz-when">
            <span>{words.sat}</span>
            <div
              className="pz-dates"
              role="radiogroup"
              aria-label={words.sat}
              onKeyDown={pickWithArrows}
              style={
                { "--n": p.cohorts.length, "--at": p.cohorts.indexOf(cohort) } as CSSProperties
              }
            >
              <i aria-hidden="true" />
              {p.cohorts.map((c, k) => (
                <button
                  key={c.sat}
                  type="button"
                  role="radio"
                  aria-checked={c === cohort}
                  tabIndex={c === cohort ? 0 : -1}
                  onClick={() => setWhen(k)}
                >
                  {c.sat}
                </button>
              ))}
            </div>
            <p aria-live="polite">
              <small>
                {words.starts} {cohort.starts}
              </small>
              <small>
                {words.closes} {cohort.closes}
              </small>
            </p>
          </div>
        ) : p.closed ? (
          <div className="pz-when">
            <p>
              <small>{p.closed}</small>
            </p>
          </div>
        ) : null}
        {owned === p.id ? (
          <p className="pz-yours">{words.yours.replace("{plan}", p.name)}</p>
        ) : held && comesWith(p.id) ? (
          <p className="pz-yours">{words.included.replace("{plan}", held.name)}</p>
        ) : onPick ? (
          <button type="button" className="btn pz-go" onClick={() => onPick(p.id, href)}>
            {go}
          </button>
        ) : (
          <a className="btn pz-go" href={href}>
            {go}
          </a>
        )}
        {p.lead ? <p className="pz-lead">{p.lead}</p> : null}
        <ul className="pz-list">
          {p.bullets.map((x) => (
            <li key={x}>
              <Check />
              {x}
            </li>
          ))}
        </ul>
      </article>
    );
  };

  const alone = only ? [...self, ...tutor].find((p) => p.id === only) : null;
  if (alone)
    return (
      <div className="pz pz-plans" data-in="sheet">
        <div className="pz-cards" style={{ "--n": 1 } as CSSProperties}>
          {card(alone, 0)}
        </div>
        {pop ? <AwardCard a={pop} onClose={close} /> : null}
      </div>
    );
  return (
    // on the Pricing page this frame draws nothing (pricing.css: display: contents)
    <div className="pz pz-plans" data-side={side} data-in={inSheet ? "sheet" : undefined}>
      <div className="pz-switch" role="tablist" onKeyDown={pickWithArrows}>
        <i aria-hidden="true" />
        {(["self", "tutor"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={side === k}
            tabIndex={side === k ? 0 : -1}
            onClick={() => setSide(k)}
          >
            {sides[k]}
          </button>
        ))}
      </div>
      <div
        className="pz-cards"
        key={side}
        role="tabpanel"
        aria-label={sides[side]}
        style={{ "--n": plans.length } as CSSProperties}
      >
        {plans.map(card)}
      </div>
      <p className="pz-foot">
        {side === "tutor" ? <a href={links.guarantee}>{words.link}</a> : null}
      </p>
      {pop ? <AwardCard a={pop} onClose={close} /> : null}
    </div>
  );
}
