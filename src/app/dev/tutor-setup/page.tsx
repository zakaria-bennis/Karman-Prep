// /dev/tutor-setup: a tutor's guided setup inside the real tutor portal, for a made-up tutor (founder,
// 2026-12-29: he approves it before it is finished). With nothing chosen it is a list.
//   ?at=zoom|checking|fix|calendar|google|microsoft|apple|done     where the setup stands
//   ?at=fix&off=plan|cloud|transcript|auto                         the Zoom setting that is off
//   ?night=0                                                       light mode (dark is the default)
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
  title: "Tutor setup (dev)",
  robots: { index: false, follow: false },
};

const Params = z.object({
  at: z.enum(PLACES).optional(),
  off: z.enum(OFF).default("transcript"),
});

export default async function TutorSetupDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = Params.safeParse(await searchParams);
  if (!p.success) notFound();
  const { at, off } = p.data;
  if (!at) return <Choices />;
  return <Preview key={`${at} ${off}`} data={sampleTutor(Date.now(), false)} at={at} off={off} />;
}
