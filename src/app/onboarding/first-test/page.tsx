// Where a new account from the free practice test page lands (founder, 2026-12-24): the full test, or the
// 30-minute level check for a student who is short on time. ?test= names the one already chosen on the free
// test page, which then opens by itself. In the plan-finder's frame and landscape.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { isTest, signUpFor } from "@/components/site/free-test/paths";
import { litFonts } from "@/components/site/home/fonts";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";
import { FirstTest } from "./FirstTest";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your first test", robots: { index: false } };

export default async function FirstTestPage({
  searchParams,
}: {
  searchParams: Promise<{ test?: string }>;
}) {
  const { userId } = await safeAuth();
  if (!userId) {
    const { test } = await searchParams;
    redirect(signUpFor(isTest(test) ? test : undefined));
  }
  // a new account becomes a student's here, before either test asks for it; an existing one is untouched
  await ensureUserRow(userId);
  const { clerkId } = await resolveEffectiveClerkId(userId);
  const role = await resolveEffectiveRole(clerkId);
  // a parent or a tutor cannot take a test: their own portal is the place for them
  if (role !== "student" && role !== "admin") redirect("/portal");
  return (
    <SitePage kind="lit" bare noTheme drive="steps" className={litFonts}>
      <FirstTest />
    </SitePage>
  );
}
