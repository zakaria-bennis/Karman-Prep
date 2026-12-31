// What an outside tutor is told about who hears of a change to a session of their own. Pure.

/** Kept in the mail log for each session whose move the family was emailed about, so a cancel right after is told too. */
export const movedKey = (sessionId: string) => `own-moved:${sessionId}`;

/** Who gets the email. "none": no address is saved. "off": these emails are switched off. */
export interface Hears {
  student: boolean;
  parents: "sent" | "none" | "off";
}
export type OwnMails = Record<"added" | "canceled" | "missed", Hears>;

/** "Leo and the parents get an email about it." */
export function hearsLine({ student, parents }: Hears, first: string): string {
  if (!student && parents !== "sent")
    return `We don't email ${first} or the parents about it, so tell them yourself.`;
  if (student && parents === "sent") return `${first} and the parents get an email about it.`;
  if (parents === "sent")
    return `The parents get an email about it. ${first} doesn't, so tell ${first} yourself.`;
  const why = parents === "none" ? "No parents' email is saved" : "The parents don't";
  return `${first} gets an email about it. ${why}, so tell the parents yourself.`;
}
