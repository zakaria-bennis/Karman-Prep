// /dev/tutor-setup: a tutor's guided setup, and three designs of the Connections in Account to pick from,
// inside the real tutor portal, for a made-up tutor (founder, 2026-12-29). With nothing chosen it is a list.
//   ?part=setup&at=zoom|checking|fix|calendar|google|microsoft|apple|done     where the setup stands
//   ?part=setup&at=fix&off=plan|cloud|transcript|auto                         the Zoom setting that is off
//   ?part=connections&design=a|b|c&state=new|good|fix|unsure                  what the last check found
//   ?night=0                                                                  light mode (dark is the default)
// Every button works on made-up answers: nothing here signs in anywhere or reads a database.
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { sampleTutor } from "../tutor-tour/sample";
import Choices from "./Choices";
import Preview from "./Preview";
import { OFF, PLACES } from "./setup-steps";

export const metadata: Metadata = {
  title: "Tutor setup and connections (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  part: z.enum(["setup", "connections"]).optional(),
  design: z.enum(["a", "b", "c"]).default("a"),
  at: z.enum(PLACES).default("zoom"),
  off: z.enum(OFF).default("transcript"),
  state: z.enum(["new", "good", "fix", "unsure"]).default("good"),
});

export default async function TutorSetupDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const { part, design, at, off, state } = p.data;
  if (!part) return <Choices />;
  return (
    <Preview
      key={`${part} ${design} ${at} ${off} ${state}`}
      data={sampleTutor(Date.now(), false)}
      part={part}
      design={design}
      at={at}
      off={off}
      state={state}
    />
  );
}
