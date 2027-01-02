// The Contact page's checks, run on the visitor's screen (ContactChat.tsx) and again on the server
// (app/(site)/contact/actions.ts). They name what is wrong; the page has the words for it (ContactSections.tsx).
import { okEmail } from "./lead-rules";

/** The longest message taken: about two pages. */
export const MESSAGE_MAX = 4000;

export type ContactField = "name" | "email" | "message";
export type ContactProblem = "error name" | "error email" | "error message" | "error long";

/** What is wrong with an answer, or nothing. */
export const CONTACT_RULES: Record<ContactField, (v: string) => ContactProblem | undefined> = {
  // it is only read by a person here, so "Anna & Tom" or "Gus 3rd" will do: anything with a letter in it
  name: (v) => (/\p{L}/u.test(v) && v.trim().length <= 60 ? undefined : "error name"),
  email: (v) => (okEmail(v) ? undefined : "error email"),
  message: (v) => {
    const length = v.trim().length;
    if (!length) return "error message";
    return length > MESSAGE_MAX ? "error long" : undefined;
  },
};
