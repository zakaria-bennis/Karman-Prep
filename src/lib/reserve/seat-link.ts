// Why a seat's own link did not open: the student's (/reserve/claim) or the parents' (/reserve/parent). Both
// send the visitor to /join/seat, which says it and offers the way on. Pure, so it is tested by itself.
export type SeatLink = "student" | "parent";

/** Every answer of claimReservation and joinAsParent that opens nothing, and "error" for one that broke. */
export const SEAT_LINK_WHYS = [
  "parent",
  "taken",
  "has-seat",
  "other-name",
  "full",
  "not-a-parent",
  "unpaid",
  "missing",
  "error",
] as const;
export type SeatLinkWhy = (typeof SEAT_LINK_WHYS)[number];

const TOKEN = /^[0-9a-f-]{36}$/i;

export const seatLinkPath = (link: SeatLink, token: string, why: SeatLinkWhy) =>
  `/join/seat?why=${why}&${link === "student" ? "r" : "p"}=${encodeURIComponent(token)}`;

/** The link and the reason in the address, read back; anything else is a link that doesn't work. `back` is the
 *  seat's own link, never text from the address. */
export function readSeatLink(q: { why?: string; r?: string; p?: string }): {
  link: SeatLink;
  token: string;
  why: SeatLinkWhy;
  back: string | null;
} {
  const link = q.p === undefined ? "student" : "parent";
  const token = String((link === "student" ? q.r : q.p) ?? "");
  const why = SEAT_LINK_WHYS.find((w) => w === q.why);
  if (!why || !TOKEN.test(token)) return { link, token: "", why: "missing", back: null };
  const back = link === "student" ? `/reserve/claim?r=${token}` : `/reserve/parent?p=${token}`;
  return { link, token, why, back };
}
