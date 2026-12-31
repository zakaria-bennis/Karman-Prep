// The guarantee page (founder, 2026-11-13: clear, short and calm; remade 2026-12-27). It opens on the numbers
// themselves: the points each plan guarantees by starting score, and what comes back when a score falls short.
// Then what each side does, with three pictures of how a parent watches it. Then how to claim, one drawn picture
// to a step, and what we check. The main button waits at the bottom.
//   One choice runs through the page (guarantee/choice.tsx): the plan pressed on the table's top bar is also the
// plan whose steps are shown. Words: site-copy.ts sections 51 to 56, and section 8 for the two lists. Numbers:
// offer.ts. Styles: guarantee.css, guarantee-walk.css.
import { Btn } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import {
  GUARANTEE as G,
  MARCH_PROGRAM as MP,
  PRO_GUARANTEE as PG,
  guaranteedGain,
  guaranteeBandLabel,
  proGuaranteedGain,
} from "@/lib/marketing/offer";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { ClaimWalk } from "./guarantee/ClaimWalk";
import { PlanChoice, type Plan } from "./guarantee/choice";
import { Points } from "./guarantee/Points";
import type { SceneName } from "./guarantee/scenes";
import { Sides } from "./guarantee/Sides";
import { EmailArt, MessageArt, PortalArt } from "./guarantee/seen-art";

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
/** The picture of each step, in the order of the plan's steps. */
const SCENES: Record<Plan, SceneName[]> = {
  group: ["send", "class", "weekly", "sat", "new"],
  p20: ["send", "session", "weekly", "sat", "new"],
  pro: ["send", "days", "ten", "exams", "result"],
};
/** "16 of 18", and how full its bar is. */
const of = (n: number, all: number, unit = "") => ({
  value: `${n} of ${all}${unit}`,
  share: n / all,
});
const steps = (words: string, scenes: SceneName[]) =>
  pairs(words).map(([title, text], i) => ({ title, text, scene: scenes[i]! }));

export default function GuaranteeSections() {
  const open = section(51);
  const points = section(52);
  const miss = section(53);
  const seen = section(55);
  const claim = section(56);
  const home = section(8);
  const sides = (ours: string, theirs: string) =>
    [
      [home["we do title"], list(ours)],
      [home["you do title"], list(theirs)],
    ] as const;
  const [from, back] = list(seen.message);
  const [start, day, days, classes, sessions, tests, practice, daily, exams, sat, score] = list(
    claim.scenes
  );
  const [[label, plans]] = pairs(claim.switch);
  const tabs = { label, names: plans.split(" = ") };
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
              headline: { taught: open.headline, pro: open["pro headline"] },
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
          <Sides
            title={seen.sides}
            tabs={tabs}
            lists={{
              group: sides(home["we do"], home["you do"]),
              p20: sides(seen["private we do"], seen["private you do"]),
              pro: sides(seen["pro we do"], seen["pro you do"]),
            }}
            grace={section(24).grace}
          />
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
              tabs,
              steps: {
                group: steps(claim["cohort steps"], SCENES.group),
                p20: steps(claim["private steps"], SCENES.p20),
                pro: steps(claim["pro steps"], SCENES.pro),
              },
              notes: {
                group: `${claim.note} ${claim["cohort note"]}`,
                p20: claim.note,
                pro: claim["pro note"],
              },
              scene: {
                start: START,
                names: {
                  start,
                  day,
                  days,
                  classes,
                  sessions,
                  tests,
                  practice,
                  daily,
                  exams,
                  sat,
                  score,
                },
                classes: of(G.minClassesAttended, MP.totalClasses),
                practice: { value: `${G.practicePct}%`, share: G.practicePct / 100 },
                tests: MP.fullLengthTests,
                days: PG.windowDays,
                dailyShare: of(PG.dailyTenDays, PG.windowDays, " days"),
                exams: PG.fullExams,
              },
              ends: {
                group: START + (guaranteedGain(START, "cohort") ?? 0),
                p20: START + (guaranteedGain(START, "private") ?? 0),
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
