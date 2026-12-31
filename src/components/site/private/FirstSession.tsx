"use client";

// "First session Saturday, January 9, at 4 PM", in the family's own time once their browser says where they are;
// until then in Central, and it says so.
import { useEffect, useState } from "react";
import { deviceZone, sayCall } from "@/lib/calls/times";
import { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";

export default function FirstSession({ at }: { at: number }) {
  const [zone, setZone] = useState("");
  useEffect(() => setZone(deviceZone()), []);
  return <>{sayCall(PRIVATE_ORDER.family.first, at, zone)}</>;
}
