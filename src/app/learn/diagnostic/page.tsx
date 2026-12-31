import type { Metadata } from "next";
import { DiagnosticFlow } from "@/components/quiz-flows/Flows";
import { loadFlowUser, loadTold } from "@/components/quiz-flows/load-user";
import { latestRunOfKind } from "@/lib/assembler/run-store";
import { startDiagnostic } from "@/lib/assembler/runs";
import { diagnosticRetakesLeft } from "@/lib/assembler/diagnostic-record";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Level check" };

/** The level check, assembled from the live question bank. */
export default async function DiagnosticRunPage() {
  const { clerkId, user } = await loadFlowUser();
  const latest = await latestRunOfKind(clerkId, "diagnostic").catch(() => null);
  // A finished diagnostic with a granted retake asks before starting the retake.
  const retake = !!latest?.completedAt && (await diagnosticRetakesLeft(clerkId).catch(() => 0)) > 0;
  // the questions come with the page, so nothing is asked for again once it is on screen
  const saved = latest && !retake ? await startDiagnostic(clerkId).catch(() => null) : null;
  const told = await loadTold(clerkId);
  return <DiagnosticFlow user={{ ...user, told }} saved={saved} retake={retake} />;
}
