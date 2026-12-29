"use client";

import TutorPortal from "@/app/tutor/_portal/Shell";
import type { TutorData } from "@/lib/tutor-portal/types";
import LinksList from "./LinksList";
import LinksOpen from "./LinksOpen";
import LinksPicture from "./LinksPicture";
import SetupChecklists from "./SetupChecklists";
import SetupOne from "./SetupOne";
import SetupPicture from "./SetupPicture";
import type { At, Found } from "./model";

const SETUP = { a: SetupOne, b: SetupChecklists, c: SetupPicture };
const LINKS = { a: LinksList, b: LinksOpen, c: LinksPicture };

export default function Preview({
  data,
  design,
  part,
  at,
  state,
}: {
  data: TutorData;
  design: "a" | "b" | "c";
  part: "setup" | "connections";
  at: At;
  state: Found;
}) {
  const Setup = SETUP[design];
  const Links = LINKS[design];
  return (
    <TutorPortal
      data={data}
      trial={part === "setup" ? { page: <Setup at={at} /> } : { pane: <Links state={state} /> }}
    />
  );
}
