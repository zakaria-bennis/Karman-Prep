/** The address of a reserved seat's payment page (/reserve/pay). `parentToken` is the seat's own secret
 *  parent link: with it the page opens for a parent who is not the account that made the reservation.
 *  `session` is the checkout Stripe says was just finished. */
export function seatPayPath(
  id: string,
  { parentToken, session }: { parentToken?: string | null; session?: string } = {}
): string {
  const p = parentToken ? `&p=${encodeURIComponent(parentToken)}` : "";
  const s = session ? `&s=${encodeURIComponent(session)}` : "";
  return `/reserve/pay?id=${encodeURIComponent(id)}${p}${s}`;
}

/** Whether a link carries this seat's own secret parent token, as the parents' emails do. */
export const isSeatParent = (r: { parent_token: string }, token: string) =>
  !!token && token === r.parent_token;

/** Another parent address: the seat's links are new too, so one already sent opens nothing. */
export const newLinks = (seat: { parent_email: string }, email: string) =>
  seat.parent_email.trim().toLowerCase() === email.trim().toLowerCase()
    ? {}
    : { parent_token: crypto.randomUUID(), claim_token: crypto.randomUUID() };
