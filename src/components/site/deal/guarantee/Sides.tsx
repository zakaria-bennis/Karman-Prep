"use client";

// The guarantee page's "How the guarantee works": what we do and what the student does, for the plan pressed on
// the points table. The Cohort's lists also stand for Private, as on the home page; Pro has its own, as it has
// no classes and no money back.
import { Tick } from "@/components/site/company/parts";
import { useChoice } from "./choice";

type Lists = readonly (readonly [title: string, items: readonly string[]])[];

export function Sides({ taught, pro }: { taught: Lists; pro: Lists }) {
  const { plan } = useChoice();
  return (
    <div className="gq-card gq-sides">
      {(plan === "pro" ? pro : taught).map(([title, items]) => (
        <div key={title}>
          <h3>{title}</h3>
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
    </div>
  );
}
