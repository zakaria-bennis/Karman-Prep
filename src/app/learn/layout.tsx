// ============================================================
// Learn portal route layout — auth guard + learn shell.
// ============================================================

import { safeAuth } from "@/lib/auth/dev-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { FirstLayout } from "@/components/learn/quiz-shell/use-quiz-layout";
import { firstLayoutOf } from "@/lib/quiz/first-layout";
import LearnLayout from "@/components/learn/LearnLayout";
import ViewAsBanner from "@/components/admin/ViewAsBanner";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { userId } = await safeAuth();
  if (!userId) redirect("/auth/sign-in");

  return (
    <>
      <ViewAsBanner />
      {/* a quiz or an exam opened by its address is drawn here first, for the device that asks for it */}
      <FirstLayout layout={firstLayoutOf(await headers())}>
        <LearnLayout>{children}</LearnLayout>
      </FirstLayout>
    </>
  );
}
