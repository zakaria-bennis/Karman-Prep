"use server";
// The student takes the hours bought for them (src/lib/private-orders/join.ts). Only ever for the signed-in
// account, never an id from the form.
import { redirect } from "next/navigation";
import { z } from "zod";
import { joinHours, type Joined } from "@/lib/private-orders/join";
import { orders, studentByLink, sure } from "@/lib/private-orders/store";
import { reservingAccount } from "@/lib/reserve/buyer";

const TOKEN = z.string().regex(/^[A-Za-z0-9_-]{44}$/);

export async function takeHours(form: FormData) {
  const token = TOKEN.safeParse(form.get("token"));
  if (!token.success) redirect("/portal");
  const here = `/join/hours/${token.data}`;
  // the page said that their Pro plan ends by it; without that, and with a plan to end, it comes back and says so
  const told = form.get("told") === "1" ? "now" : undefined;
  const me = await reservingAccount();
  if (!me) redirect(`/auth/sign-up?redirect_url=${encodeURIComponent(here)}`);
  let done: Joined | "server" = "server";
  try {
    const found = await studentByLink(token.data);
    const account = sure(
      await orders().from("users").select("id, clerk_id, role").eq("clerk_id", me.clerkId).single(),
      "the account"
    ) as { id: string; clerk_id: string; role: string | null };
    if (found) done = await joinHours(found.order, found.student, account, { told });
  } catch (e) {
    console.error("[private-orders] the hours were not taken", e);
  }
  if (done === "joined" || done === "yours") redirect("/dashboard/student?welcome=1");
  redirect(`${here}?why=${done}`);
}
