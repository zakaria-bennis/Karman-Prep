"use client";

// What every parent screen can reach: the data read on the server, a way to another page, the
// placard for a message or a session, and the small note that says a thing was saved or sent.
import { createContext, useContext, useState, type ReactNode } from "react";
import type { SendKind } from "@/lib/parent/messages-model";
import type { ChildView, ParentView } from "@/lib/parent/view";
import type { Page } from "./nav";

/** Writing to the tutor, or to Karman support with no tutor (Sheet.tsx). */
export interface MessageAsk {
  kind: SendKind;
  sessionId?: string;
}
/** Booking, moving or canceling a Private session (BookSheet.tsx). */
export type BookingAsk = { kind: "book" } | { kind: "move" | "cancel"; sessionId: string };
/** Watching a past session (WatchSheet.tsx). */
export type WatchAsk = { kind: "watch"; sessionId: string };
export type Ask = MessageAsk | BookingAsk | WatchAsk;
export const isBooking = (ask: Ask): ask is BookingAsk =>
  ask.kind === "book" || ask.kind === "move" || ask.kind === "cancel";

export interface ParentPortal {
  data: ParentView;
  child: ChildView | null;
  rail: boolean;
  still: boolean;
  dark: boolean;
  setDark: (dark: boolean) => void;
  go: (page: Page) => void;
  ask: (ask: Ask) => void;
  say: (text: string, ok?: boolean) => void;
  /** Re-reads the page's data from the server (after a save). */
  refresh: () => void;
}

export const Ctx = createContext<ParentPortal | null>(null);

export function useParent(): ParentPortal {
  const v = useContext(Ctx);
  if (!v) throw new Error("useParent outside the parent portal");
  return v;
}

/** The open child; the screens that need one are only shown with one. */
export function useChild(): ChildView {
  const c = useParent().child;
  if (!c) throw new Error("no child open");
  return c;
}

/** One page of one child, to its last frame: while it slides away the portal has already opened another child,
 *  and a calendar or a line with a day chosen on it must not be handed the other one's days (2027-01-01: the
 *  whole page failed). */
export function OneChild({ children }: { children: ReactNode }) {
  const now = useParent();
  const [mine, setMine] = useState(now);
  const same = now.child?.id === mine.child?.id;
  if (same && now !== mine) setMine(now);
  return <Ctx.Provider value={same ? now : mine}>{children}</Ctx.Provider>;
}
