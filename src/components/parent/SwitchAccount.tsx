"use client";

/* Signs this account out and opens sign-in, coming back to the same page with the other account. */
import { useClerk } from "@clerk/nextjs";
import { signOutFully } from "@/lib/auth/sign-out";

export function SwitchAccount({
  backTo,
  className = "kp-textbtn",
}: {
  backTo: string;
  className?: string;
}) {
  const clerk = useClerk();
  const signIn = `/auth/sign-in?redirect_url=${encodeURIComponent(backTo)}`;
  return (
    <button className={className} type="button" onClick={() => void signOutFully(clerk, signIn)}>
      Sign in with another account
    </button>
  );
}
