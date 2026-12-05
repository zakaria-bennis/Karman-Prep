"use client";

// The three designs, each moving through the same made-up plan (preview.tsx).
import { DesignPass } from "./DesignPass";
import { DesignRows } from "./DesignRows";
import { DesignTimeline } from "./DesignTimeline";
import { useBillingDemo, type Design, type Start } from "./preview";

export default function Designs({
  design,
  start,
  dark,
}: {
  design: Design;
  start: Start;
  dark: boolean;
}) {
  const demo = useBillingDemo(start);
  if (design === "pass") return <DesignPass demo={demo} dark={dark} />;
  if (design === "timeline") return <DesignTimeline demo={demo} dark={dark} />;
  return <DesignRows demo={demo} dark={dark} />;
}
