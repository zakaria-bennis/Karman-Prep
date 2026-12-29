"use client";

// The guarantee page's "How the guarantee works": what we do and what the student does, for the plan chosen here or
// on the points table. The Cohort's lists are the home page's, and only the Cohort can make something up.
import { Tick } from "@/components/site/company/parts";
import { PlanSwitch, useChoice, type Plan } from "./choice";

type Lists = readonly (readonly [title: string, items: readonly string[]])[];

export function Sides({
  title,
  tabs,
  lists,
  grace,
}: {
  title: string;
  tabs: { label: string; names: readonly string[] };
  lists: Record<Plan, Lists>;
  /** The one class and the one test a Cohort student may make up. */
  grace: string;
}) {
  const { plan } = useChoice();
  return (
    <>
      <div className="gw-top">
        <h2 id="sides-h">{title}</h2>
        <PlanSwitch {...tabs} />
      </div>
      <div className="gq-card gq-sides" key={plan}>
        {lists[plan].map(([name, items]) => (
          <div key={name}>
            <h3>{name}</h3>
            <ul>
              {items.map((x) => (
                <li key={x}>
                  <Tick />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {plan === "group" && <p className="gq-grace">{grace}</p>}
      </div>
    </>
  );
}
