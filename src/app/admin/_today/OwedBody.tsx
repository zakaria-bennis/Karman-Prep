"use client";

// The rows of what someone is owed (lib/admin/portal/needs-owed.ts): what he needs to know, and the way
// to the page where it is settled.
import Link from "next/link";
import { kit } from "@/components/portal-kit/kit";
import op from "../_portal/opens.module.css";
import { Facts } from "./Facts";
import { Reach } from "./Reach";
import type { Of } from "./settle";

/** The button that leads to where each is settled. */
const GO = {
  private: "Choose a tutor",
  pay: "Approve in Money",
  paused: "Review the pause",
  class: "Make the class",
} as const;

export function OwedBody({ need }: { need: Of<"private" | "pay" | "paused" | "class"> }) {
  return (
    <>
      <Facts facts={need.facts}>
        <Reach email={need.email} />
      </Facts>
      <div className={op.buttons}>
        <Link className={kit.go} href={need.page}>
          {GO[need.kind]}
        </Link>
      </div>
    </>
  );
}
