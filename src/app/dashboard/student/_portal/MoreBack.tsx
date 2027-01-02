"use client";
// More, on the phone's bar (moreBar.ts), is left as it was opened: Back turns the bar to its first pictures, and so does
// coming back to one of their pages. Back used to leave the page with the bar still turned, More lit over a page that
// has its own picture (found 2027-01-01).
import { useEffect } from "react";
import { BackCloses } from "./play/backCloses";
import type { Page } from "./plans";

export function MoreBack({
  turned,
  page,
  away,
  onTurn,
}: {
  turned: boolean;
  page: Page;
  /** The pages behind More. */
  away: readonly Page[];
  onTurn: (to: boolean) => void;
}) {
  const behind = away.includes(page) || page === "account";
  useEffect(() => {
    if (!behind) onTurn(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as the page changes, and only then
  }, [page]);
  return turned && !behind ? <BackCloses onBack={() => onTurn(false)} /> : null;
}
