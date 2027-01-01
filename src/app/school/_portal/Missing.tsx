"use client";
// The school portal's two bad moments for a whole page, in one place so every school page says the same
// words: a page or class that is not yours (or was closed or taken off), and a page that could not be read. Used by
// the portal's own not-found and error pages, and by the board and the report, which sit outside the
// portal's frame.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { reportError } from "@/lib/observability/browser-errors";
import { GO } from "./btn";
import s from "./school.module.css";

export function NotFoundPanel() {
  return (
    <Panel label="Not found" className={s.hollow}>
      <Empty
        title="Nothing here"
        action={
          <Link className={GO} href="/school">
            Go to Today
          </Link>
        }
      >
        It was closed or taken off, or it isn&apos;t yours.
      </Empty>
    </Panel>
  );
}

export function ErrorPanel({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  // what broke is told to us too, not only to the one who sees this
  useEffect(() => reportError(error), [error]);
  return (
    <Panel label="Not loaded" className={s.hollow}>
      <Empty
        title="This page didn't load"
        action={
          <button
            type="button"
            className={GO}
            // reads the page again from the server, then draws it
            onClick={() =>
              startTransition(() => {
                router.refresh();
                reset();
              })
            }
          >
            Try again
          </button>
        }
      >
        Your classes are safe.
      </Empty>
    </Panel>
  );
}
