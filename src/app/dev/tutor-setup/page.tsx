// /dev/tutor-setup: three designs of a tutor's guided setup and three of the Connections in Account, inside the
// real tutor portal, for a made-up tutor (founder, 2026-12-29: he picks one of each before it is finished).
// With nothing chosen it is a list of them all.
//   ?design=a|b|c
//   ?part=setup&at=zoom|checking|fix|calendar|done      where the setup stands
//   ?part=connections&state=new|good|fix|unsure         what the last check found
//   ?night=0                                            light mode (dark is the default)
// Every button works on made-up answers: nothing here signs in anywhere or reads a database.
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { sampleTutor } from "../tutor-tour/sample";
import Choices from "./Choices";
import Preview from "./Preview";

export const metadata: Metadata = {
  title: "Tutor setup designs (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  design: z.enum(["a", "b", "c"]).optional(),
  part: z.enum(["setup", "connections"]).default("setup"),
  at: z.enum(["zoom", "checking", "fix", "calendar", "done"]).default("zoom"),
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
  const { design, part, at, state } = p.data;
  if (!design) return <Choices />;
  return (
    <Preview
      key={`${design} ${part} ${at} ${state}`}
      data={sampleTutor(Date.now(), false)}
      design={design}
      part={part}
      at={at}
      state={state}
    />
  );
}
