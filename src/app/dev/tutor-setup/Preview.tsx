"use client";

import TutorPortal from "@/app/tutor/_portal/Shell";
import type { TutorData } from "@/lib/tutor-portal/types";
import Setup from "./Setup";
import type { At, Off } from "./setup-steps";

export default function Preview({ data, at, off }: { data: TutorData; at: At; off: Off }) {
  return <TutorPortal data={data} trial={<Setup at={at} off={off} />} />;
}
