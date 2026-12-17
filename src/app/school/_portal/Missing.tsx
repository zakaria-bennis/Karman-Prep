"use client";
// The school portal's two bad moments for a whole page, in one place so every school page says the same
// words: a page or class that is not yours (or was closed), and a page that could not be read. Used by
// the portal's own not-found and error pages, and by the classroom screen and the report, which sit
// outside the portal's frame.
import Link from "next/link";
import { Empty, Panel } from "@/components/portal-kit/kit";
import { Art } from "./bits";
import { GO } from "./btn";
import s from "./school.module.css";

export function NotFoundPanel() {
  return (
    <Panel label="Not found">
      <Empty art={<Art name="calm" />} title="Nothing here">
        This class or page isn&apos;t one of yours, or it was closed.
      </Empty>
      <div className={s.center}>
        <Link className={GO} href="/school">
          Back to Today
        </Link>
      </div>
    </Panel>
  );
}

export function ErrorPanel({ reset }: { reset: () => void }) {
  return (
    <Panel label="Not loaded">
      <Empty art={<Art name="calm" />} title="This page didn't load">
        Your classes are safe. It was a hiccup reading them.
      </Empty>
      <div className={s.center}>
        <button type="button" className={GO} onClick={reset}>
          Try again
        </button>
      </div>
    </Panel>
  );
}
