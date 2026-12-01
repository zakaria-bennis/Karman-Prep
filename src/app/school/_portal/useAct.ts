"use client";
// Runs a school action from a button: shows what it did (or what went wrong) as a toast, plays the
// portal's small sound, and redraws the page from the server when it worked.
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Result } from "../actions";
import { useToast } from "./Frame";

export function useAct() {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, after?: (r: Result) => void) =>
    start(async () => {
      let r: Result;
      try {
        r = await fn();
      } catch (e) {
        // a redirect (to Stripe) is thrown by design; let it through
        if (e && typeof e === "object" && "digest" in e) throw e;
        r = { ok: false, message: "Something went wrong. Try again." };
      }
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) router.refresh();
      after?.(r);
    });
  return { run, pending };
}
