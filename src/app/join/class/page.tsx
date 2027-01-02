// /join/class: a student joins their school class with its code in Settings (Parent, tutor and
// class), with the code filled in from ?code=. Signed out, they make an account (or sign in from there) and come back here.
// A parent or a tutor is told the link is for the student.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { askFirst } from "@/lib/onboarding/link-back";
import { toSettings } from "@/lib/portal/settings-redirects";
import { ForStudent, notStudent, unasked } from "../ForStudent";

export const metadata: Metadata = {
  title: "Join your class",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const clean = (code ?? "").toUpperCase().slice(0, 12);
  const back = clean ? `/join/class?code=${encodeURIComponent(clean)}` : "/join/class";
  const { userId } = await safeAuth();
  const other = userId && (await notStudent(userId));
  if (other)
    return (
      <ForStudent who={other.who} what="It puts them in their class at school." backTo={back} />
    );
  // the code waits in a student's Settings: a new account says who it is for first, and comes back here with it
  if (userId && (await unasked(userId))) redirect(askFirst(back));
  return toSettings("people", { class: clean }, back);
}
