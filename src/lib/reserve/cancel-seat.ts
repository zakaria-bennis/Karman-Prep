// How a paid Cohort seat is canceled. Alone in its file: the portals show it, and later-words.ts brings the whole
// Reserve text and the money tables with it.
import { CONTACT } from "@/lib/marketing/offer";

/** For the family that pays, wherever the portal shows the seat (2027-01-01: nothing said how). What comes back is
 *  said before paying and in the receipt (plans/cancel-words.ts): a seat keeps the terms it was sold with. */
export const CANCEL_SEAT = `To cancel the seat, email ${CONTACT.billing}. What you get back is on the Refunds page.`;
