"use client";

import { hasEarlierPage } from "@/lib/navigation/earlier-page";

// The way back from a page that is not there: to the page before, or home when there is none (a link opened in a
// new tab). A plain link, so it works before the page's code does.
export default function BackLink({ children }: { children: string }) {
  return (
    <a
      href="/"
      onClick={(event) => {
        if (!hasEarlierPage()) return;
        event.preventDefault();
        window.history.back();
      }}
    >
      {children}
    </a>
  );
}
