"use client";

import TutorPortal from "@/app/tutor/_portal/Shell";
import type { TutorData } from "@/lib/tutor-portal/types";
import LinksList from "./LinksList";
import LinksOpen from "./LinksOpen";
import LinksPicture from "./LinksPicture";
import Setup from "./Setup";
import type { Found } from "./model";
import type { At, Off } from "./setup-steps";

const LINKS = { a: LinksList, b: LinksOpen, c: LinksPicture };

export default function Preview({
  data,
  part,
  design,
  at,
  off,
  state,
}: {
  data: TutorData;
  part: "setup" | "connections";
  design: "a" | "b" | "c";
  at: At;
  off: Off;
  state: Found;
}) {
  const Links = LINKS[design];
  return (
    <TutorPortal
      data={data}
      trial={
        part === "setup" ? { page: <Setup at={at} off={off} /> } : { pane: <Links state={state} /> }
      }
    />
  );
}
