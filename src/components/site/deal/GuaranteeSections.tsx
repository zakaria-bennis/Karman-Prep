// The guarantee page (founder, 2026-11-13: clear, short and calm; remade 2026-12-27). It opens on the numbers
// themselves: the points each plan guarantees by starting score, and what comes back when a score falls short.
// Then what each side does, with three pictures of how a parent watches it. Then how to claim, acted out by Karman,
// and what we check. The main button waits at the bottom.
//   One choice runs through the page (guarantee/choice.tsx): the plan pressed on the table's top bar is also the
// plan whose steps are shown. Words: site-copy.ts sections 51 to 56, and section 8 for the two lists. Numbers:
// offer.ts. Styles: guarantee.css, guarantee-walk.css.
import { Btn } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { Tick } from "@/components/site/company/parts";
import {
  GUARANTEE as G,
  PRO_GUARANTEE as PG,
  guaranteedGain,
  guaranteeBandLabel,
  proGuaranteedGain,
} from "@/lib/marketing/offer";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { ClaimWalk } from "./guarantee/ClaimWalk";
import { PlanChoice } from "./guarantee/choice";
import { Points } from "./guarantee/Points";
import type { SceneName } from "./guarantee/scenes";
import { BOARD, EmailArt, MessageArt, PortalArt } from "./guarantee/seen-art";

/** One line of the points table: the starting scores, then what each plan guarantees (null: nothing). */
export function pointRows(): { from: string; points: (string | null)[] }[] {
  return G.bands.map((b, i) => {
    const pro = proGuaranteedGain(b.upTo);
    return {
      from: guaranteeBandLabel(i),
      points: [`+${b.cohort}`, `+${b.private}`, pro === null ? null : `+${pro}`],
    };
  });
}

/** The score the made-up student in the pictures starts from. */
const START = 1180;
/** The picture each step is acted out in, in the order of the steps. */
const TAUGHT: SceneName[] = ["send", "class", "sat"];
const PRO: SceneName[] = ["send", "days", "ten", "exams", "sat"];
const steps = (words: string, scenes: SceneName[]) =>
  pairs(words).map(([title, text], i) => ({ title, text, scene: scenes[i]! }));

export default function GuaranteeSections() {
  const open = section(51);
  const points = section(52);
  const miss = section(53);
  const seen = section(55);
  const claim = section(56);
  const home = section(8);
  const [from, back] = list(seen.message);
  const [day, of, score] = list(claim.scenes);
  const [[tabs, both]] = pairs(claim.switch);
  const [taught, pro] = both.split(" = ");
  const art = [
    <PortalArt key="portal" on={seen["on track"]} />,
    <EmailArt key="email" />,
    <MessageArt key="message" from={from} back={back} />,
  ];
  return (
    <PlanChoice>
      <section className="pg-hero gq" id="top">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in gq-open">
          <Points
            words={{
              headline: open.headline,
              lede: { taught: open.text, pro: open["pro text"] },
              columns: list(points.columns),
              rows: pointRows(),
              high: pairs(points.high)[0],
              none: points.none,
              miss: miss.headline,
              back: pairs(miss.rows).map(([when, what]) => {
                const [money, line] = what.split(" = ");
                return [when, money, line];
              }),
              instead: miss.note,
              beside: miss.beside,
              proBack: pairs(miss["pro row"])[0],
              proNote: miss["pro note"],
            }}
          />
        </div>
      </section>

      <section className="sect pg-sect gq" id="sides" aria-labelledby="sides-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in co-in gq-stack rv">
          <h2 id="sides-h">{seen.sides}</h2>
          <div className="gq-card gq-sides">
            {(
              [
                [home["we do title"], home["we do"]],
                [home["you do title"], home["you do"]],
              ] as const
            ).map(([title, items]) => (
              <div key={title}>
                <h3>{title}</h3>
                <ul>
                  {list(items).map((x) => (
                    <li key={x}>
                      <Tick />
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sect pg-sect gq" id="seen" aria-labelledby="seen-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in co-in gq-stack rv">
          <div className="gq-head">
            <h2 id="seen-h">{seen.headline}</h2>
            <p className="gq-sub">{seen.text}</p>
          </div>
          <ul className="gs">
            {pairs(seen.points).map(([name, line], i) => (
              <li className="gq-card" key={name}>
                <h3>{name}</h3>
                <p>{line}</p>
                <div className="gs-art">{art[i]}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sect pg-sect gq" id="claim" aria-labelledby="claim-h">
        <div className="mist" aria-hidden="true" />
        <div className="pg-in co-in gq-stack rv">
          {/* the refund policy's link to what a Pro student does lands here (choice.tsx opens it on Pro) */}
          <span id="pro" aria-hidden="true" />
          <ClaimWalk
            words={{
              title: claim.headline,
              tabs: { label: tabs, taught, pro },
              taught: steps(claim.steps, TAUGHT),
              pro: steps(claim["pro steps"], PRO),
              notes: { taught: claim.note, pro: claim["pro note"] },
              scene: {
                day,
                start: START,
                days: PG.windowDays,
                daily: PG.dailyTenDays,
                of,
                exams: PG.fullExams,
                score,
                board: BOARD,
              },
              ends: {
                taught: START + (guaranteedGain(START, "cohort") ?? 0),
                pro: START + (proGuaranteedGain(START) ?? 0),
              },
            }}
          />
          <details className="gq-card gq-proof">
            <summary>{claim.proof}</summary>
            <ol>
              {G.proof.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </details>
          <Btn label={open.button} href={ROUTES.pricing} />
        </div>
      </section>
    </PlanChoice>
  );
}
