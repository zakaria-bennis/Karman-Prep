/*
 * "Who is this for?", asked once before a payment of an account that never said whose it is (who-for.ts): a plan
 * lands on the student's account, and a parent gets a parent's.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { ROUTES } from "@/components/site/routes";
import { safeAuth } from "@/lib/auth/dev-auth";
import { WHO_WORDS } from "@/lib/checkout/who-words";
import { WhoForm } from "./WhoForm";

export const metadata: Metadata = { title: WHO_WORDS.title, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WhoPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; term?: string }>;
}) {
  const { plan = "", term = "" } = await searchParams;
  const { userId } = await safeAuth();
  if (!userId) redirect(ROUTES.pricing);
  return (
    <JoinFrame title={WHO_WORDS.title}>
      <p className={frame.meta}>{WHO_WORDS.why}</p>
      <WhoForm plan={plan} term={term} />
    </JoinFrame>
  );
}
