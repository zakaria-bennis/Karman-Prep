// A helper's private invite link (/studio/join/<secret>). The visitor is already signed in (the
// middleware sends anyone else to sign-in and back here). Opening the page reads the link and changes
// nothing, so a link preview in a chat app can't use it up; "Start helping" binds it to this account.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { inviteState, type InviteState } from "@/lib/page-studio/access";
import { TOKEN_PATTERN } from "@/lib/page-studio/token";
import { createAdminClient } from "@/lib/supabase/server";
import JoinCard from "./JoinCard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Help review Karman",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { userId: clerkId } = await safeAuth();
  if (!clerkId)
    redirect(`/auth/sign-in?redirect_url=${encodeURIComponent(`/studio/join/${token}`)}`);
  let state: InviteState = { state: "unknown" };
  let admin = false;
  if (TOKEN_PATTERN.test(token)) {
    const { data } = await createAdminClient()
      .from("users")
      .select("id, role")
      .eq("clerk_id", clerkId)
      .maybeSingle();
    admin = data?.role === "admin";
    state = await inviteState(token, (data?.id as string | undefined) ?? null);
  }
  if (state.state === "mine") redirect("/studio");
  return <JoinCard token={token} state={state} admin={admin} />;
}
