import "server-only";
// An application as its own applicant's browser gets it back: what they said, what has arrived, and nothing else of the
// row. Once it is sent, only where it stands.
import { formatPrice, TEACH_THANKS } from "@/lib/marketing/offer";
import { newest, rowsOf } from "./files";
import type { Files, Typed } from "./rules";
import { aheadOf, typedOf, type Ahead, type Application } from "./store";
import { pageToken } from "./token";

/** What the page needs to say beside it, from offer.ts, which the page does not load. */
export interface Sent extends Ahead {
  /** Opens the page where they choose a time: this browser is theirs. */
  token: string;
  hearDays: number;
  thanks: { call: string; exam: string };
}
export type Kept =
  | {
      open: true;
      /** Opened here by the private link: only the browser that began it makes a link, or starts over. */
      guest: boolean;
      rev: number;
      step: string;
      answers: Typed;
      files: Files;
    }
  | { open: false; sent: Sent };

export function sentOf(app: Application): Sent | null {
  const ahead = aheadOf(app);
  return (
    ahead && {
      ...ahead,
      token: pageToken(app.id),
      hearDays: TEACH_THANKS.hearDays,
      thanks: { call: formatPrice(TEACH_THANKS.call), exam: formatPrice(TEACH_THANKS.exam) },
    }
  );
}
export async function keptOf(app: Application, guest: boolean): Promise<Kept | null> {
  if (app.status !== "started") {
    const sent = sentOf(app);
    return sent && { open: false, sent };
  }
  return {
    open: true,
    guest,
    rev: app.rev,
    step: app.step,
    answers: typedOf(app),
    files: newest(await rowsOf(app.id)),
  };
}
