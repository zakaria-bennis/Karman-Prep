// /join/class: a student joins their school class with its code in Settings (Parent, tutor and
// class), with the code filled in from ?code=. Signed out, they make an account (or sign in from there) and come back here.
// A parent or a tutor is told the link is for the student.
import type { Metadata } from "next";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { toSettings } from "@/lib/portal/settings-redirects";
import { ForStudent, notStudent } from "../ForStudent";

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
  // A class code from a school is a student's, and waits in their Settings: a new account without a record would be
  // asked who it is for, and lose the code on the way
  if (userId && clean) await ensureUserRow(userId);
  return toSettings("people", { class: clean }, back);
}
