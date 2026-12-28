"use client";

// The Learn pages that are not a quiz or a stage of their own (a lesson, earlier results): the page, under the
// portals' one top bar with the Library as the way back.

import { PageBar } from "@/components/portal-kit/PageBar";
import { cn } from "@/lib/utils";
import s from "./learnLayout.module.css";

export { LEARN_HEADER_CLEARANCE } from "./learn-header";

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-night">
      {/* In the page's flow (sticky, not fixed), so it never covers a page's title at any width. A quiz
          screen (its own top bar and Exit), a portal screen and an activity's stage bring their own way out,
          and this one steps away. */}
      <header
        className={cn(
          s.top,
          "[:root:has(.kp-shell)_&]:hidden [:root:has([data-quiz-bar])_&]:hidden [body:has([data-flow-stage])_&]:hidden [body:has([data-quiz-shell])_&]:hidden"
        )}
      >
        <PageBar from="Library" href="/dashboard/student?page=library" />
      </header>

      <main className="relative z-0 min-h-screen">{children}</main>
    </div>
  );
}
