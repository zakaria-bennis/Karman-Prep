// What he needs to know about a row on Today, by name.
import type { ReactNode } from "react";
import type { Fact } from "@/lib/admin/portal/needs-types";
import op from "../_portal/opens.module.css";

export function Facts({ facts, children }: { facts: Fact[]; children?: ReactNode }) {
  if (!facts.length && !children) return null;
  return (
    <dl className={op.facts}>
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      {children}
    </dl>
  );
}
