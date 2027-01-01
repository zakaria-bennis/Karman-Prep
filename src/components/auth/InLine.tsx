"use client";
import { useInLine } from "@/lib/auth/in-line";

/** Said while the page waits to ask the sign-in service again (lib/auth/in-line.ts). It is there from the start and
 *  empty, so a screen reader hears it when it speaks. */
export function InLine({ className }: { className?: string }) {
  const waiting = useInLine();
  return (
    <div role="status" className={className}>
      {waiting ? (
        <p>
          <b>A lot of sign-ins are coming from your school or network right now.</b> You&apos;re in
          line. This page tries again by itself in a few seconds.
        </p>
      ) : null}
    </div>
  );
}
