"use client";

// The rows of what someone is owed (lib/admin/portal/needs-owed.ts): what he needs to know, and the way
// to the page where it is settled.
import Link from "next/link";
import { kit } from "@/components/portal-kit/kit";
import { op } from "../_portal/opens";
import { Facts } from "./Facts";
import { Reach } from "./Reach";
import type { Of } from "./settle";

export function OwedBody({ need }: { need: Of<"private"> }) {
  return (
    <>
      <Facts facts={need.facts}>
        <Reach email={need.email} />
      </Facts>
      <div className={op.buttons}>
        <Link className={kit.go} href={need.page}>
          Choose a tutor
        </Link>
      </div>
    </>
  );
}
