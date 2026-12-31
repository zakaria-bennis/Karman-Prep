// Where a new account from the free practice test page lands (founder, 2026-12-24): the full test, or the
// 30-minute level check for a student who is short on time. ?test= names the one already chosen on the free
// test page, which then opens by itself. In the plan-finder's frame and landscape.
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { kit } from "@/components/portal-kit/kit";
import SitePage from "@/components/site/SitePage";
import { firstTest, isTest, signUpFor } from "@/components/site/free-test/paths";
import { litFonts } from "@/components/site/home/fonts";
import { safeAuth } from "@/lib/auth/dev-auth";
import { ensureUserRow } from "@/lib/auth/ensure-user";
import { resolveEffectiveClerkId, resolveEffectiveRole } from "@/lib/supabase/queries/admin";
import { FREE_TEST } from "@/lib/marketing/free-test-copy";
import { FirstTest } from "./FirstTest";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your first test", robots: { index: false } };

export default async function FirstTestPage({
  searchParams,
}: {
  searchParams: Promise<{ test?: string }>;
}) {
  const { userId } = await safeAuth();
  const { test: asked } = await searchParams;
  const test = isTest(asked) ? asked : undefined;
  if (!userId) redirect(signUpFor(test));
  // a new account becomes a student's here, before either test asks for it; an existing one is untouched
  await ensureUserRow(userId);
  const { clerkId } = await resolveEffectiveClerkId(userId);
  const role = await resolveEffectiveRole(clerkId);
  // a parent or a tutor cannot take a test: they are told whose it is
  if (role !== "student" && role !== "admin") {
    const words = FREE_TEST.choice.notStudent;
    const [title, line] = words[role === "parent" ? "parent" : "tutor"];
    return (
      <JoinFrame title={title}>
        <p>{line}</p>
        <div className={frame.actions}>
          <Link className={kit.go} href="/portal" prefetch={false}>
            {words.portal}
          </Link>
          <SwitchAccount backTo={firstTest(test)} className={kit.quiet} />
        </div>
      </JoinFrame>
    );
  }
  return (
    <SitePage kind="lit" bare noTheme drive="steps" className={litFonts}>
      <FirstTest />
    </SitePage>
  );
}
