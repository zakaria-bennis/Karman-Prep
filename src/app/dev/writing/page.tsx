// /dev/writing: the real quiz screen with made-up questions (never the bank: the repository is public),
// to write on, with a switch between the ways the writing can be shown.
// Production builds return 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WritingTrial from "./WritingTrial";

export const metadata: Metadata = {
  title: "Writing on the quiz (dev)",
  robots: { index: false, follow: false },
};

export default function WritingDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <WritingTrial />;
}
