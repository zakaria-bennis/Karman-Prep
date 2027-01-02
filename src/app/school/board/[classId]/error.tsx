"use client";
// A classroom screen that could not be read: the school portal's own words and Try again, on its landscape
// (this page sits outside the portal's frame).
import BoardFrame from "../../_portal/BoardFrame";
import { ErrorPanel } from "../../_portal/Missing";

export default function ClassPageError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <BoardFrame back="/school">
      <ErrorPanel error={error} reset={reset} />
    </BoardFrame>
  );
}
