"use client";

// While Stripe's confirmation is on its way the page asks the server again by itself, in place, so the room behind the
// words is not drawn afresh each time. The server decides what comes back: this screen, the tutor portal, or the words
// for a plan that never came.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Checking({
  href,
  from,
  checks,
  seconds,
}: {
  /** The page's own address, ready for the number of the check. */
  href: string;
  /** Checks made before the page opened (a reload keeps its place). */
  from: number;
  checks: number;
  seconds: number;
}) {
  const router = useRouter();
  useEffect(() => {
    let made = from;
    const timer = setInterval(() => {
      // with no connection the browser's own error page would take the place of this one
      if (!navigator.onLine) return;
      made += 1;
      router.replace(`${href}&try=${made}`, { scroll: false });
      if (made >= checks) clearInterval(timer);
    }, seconds * 1000);
    return () => clearInterval(timer);
    // `from` is only where it starts: each answer brings a new one, and the count goes on by itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, href, checks, seconds]);
  return (
    <div className="tw-wait" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
}
