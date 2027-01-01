"use client";

// ============================================================
// ImpersonationBanner — floating notice that appears site-wide
// whenever the admin "View as" cookie is set. Click × to exit
// back to the real admin role.
//
// Shows the target user's name when granular impersonation is
// active (audit issue #17), otherwise just the role.
//
// Exit is a submit button in a form bound to the server action, not
// an onClick: the server draws the banner, and a press before the
// page's JavaScript has started still posts the form, so it is never
// lost (an E2E run lost one, 2026-12-07). Once the page is running,
// the button is disabled while the action runs, so it cannot fire twice.
// ============================================================

import { Eye, X, Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { actionClearImpersonation } from "@/app/admin/impersonation-actions";

function ExitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      // the circle stays small; what can be pressed around it is 24 pixels, and 44 on a touch screen
      className="relative ml-1 rounded-full bg-warning/20 p-0.5 before:absolute before:-inset-1 before:content-[''] hover:bg-warning/40 active:bg-warning/40 disabled:opacity-50 [@media(pointer:coarse)]:before:-inset-3.5"
      aria-label="Exit impersonation and return to admin"
    >
      {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
    </button>
  );
}

const ROLE: Record<string, string> = { affiliate_tutor: "outside tutor" };

export default function ImpersonationBanner({
  role,
  userName,
}: {
  role: string;
  userName?: string | null;
}) {
  return (
    <div
      role="status"
      data-impersonation-banner
      className="fixed left-1/2 top-2 z-[100] inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-warning px-3 py-1.5 text-xs font-bold text-night shadow-lg ring-1 ring-warning/10"
    >
      <Eye className="h-3.5 w-3.5" />
      <span className="uppercase tracking-wide">Admin viewing as</span>
      {userName ? (
        <>
          <span className="font-extrabold">{userName}</span>
          <span className="rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wide">
            {ROLE[role] ?? role}
          </span>
        </>
      ) : (
        <span className="font-extrabold">{ROLE[role] ?? role}</span>
      )}
      <form action={actionClearImpersonation} className="contents">
        <ExitButton />
      </form>
    </div>
  );
}
