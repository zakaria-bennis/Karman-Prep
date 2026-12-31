/* A family's email and mobile number on a page anybody with its link can open: enough for them to know their own,
 * and for nobody else to use. Pure. */

/** "d•••@example.com". */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return at < 1 ? "" : `${email[0]}•••${email.slice(at)}`;
}

/** "•••• 0142". */
export const maskPhone = (phone: string): string => `•••• ${phone.replace(/\D/g, "").slice(-4)}`;
