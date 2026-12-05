"use client";

// Settings' Plan and billing folder. On the billing design page (/dev/shell/billing) it shows one of
// the three designs of Karman's own billing page; everywhere else, the folder as it is today.
import dynamic from "next/dynamic";
import { PlanPane } from "../SettingsPlan";
import type { PaneProps } from "../SettingsPanes";
import { useBillingPreview } from "./preview";

const Designs = dynamic(() => import("./Designs"));

export function PlanOrPreview(props: PaneProps) {
  const preview = useBillingPreview();
  return preview ? <Designs {...preview} dark={props.dark} /> : <PlanPane {...props} />;
}
