// The fields of the reservation form (ReserveForm.tsx): what will do in each, what is said of one that will not,
// how it is set out while typed, and its input's own settings.
import { okEmail, okName, okPhone } from "@/lib/marketing/lead-rules";
import { RESERVE as W } from "@/lib/marketing/reserve-copy";
import { tidyName } from "@/lib/marketing/typed-name";
import { PHONE_INPUT, tidyPhone } from "@/lib/marketing/typed-phone";

export type Field = "email" | "name" | "student" | "phone";

/** Whether a field's answer will do. */
export const OK: Record<Field, (v: string) => boolean> = {
  email: okEmail,
  name: okName,
  student: okName,
  phone: okPhone,
};
export const WRONG: Record<Field, string> = {
  email: W.errors.email,
  name: W.errors.name,
  student: W.errors.name,
  phone: W.errors.phone,
};
/** What to say of a field that will not do: a name left empty is missing, not mistyped. */
export const problem = (k: Field, value: string) =>
  (k === "name" || k === "student") && !value.trim() ? W.errors.noName : WRONG[k];
/** What a field shows of what is typed in it: a phone number set out, a name with nothing but its letters. */
export const tidied = (k: Field, field: HTMLInputElement, event?: Event) =>
  k === "phone" ? tidyPhone(field, event) : k === "email" ? field.value : tidyName(field, event);
/** The longest a seat holds (lib/reserve/schemas.ts). */
export const MAX = { name: 80, student: 40 } as const;
export const INPUT: Record<Field, Record<string, string | number | boolean>> = {
  email: {
    type: "email",
    inputMode: "email",
    autoComplete: "email",
    autoCapitalize: "off",
    autoCorrect: "off",
    spellCheck: false,
    maxLength: 254,
  },
  name: {
    type: "text",
    autoComplete: "name",
    autoCapitalize: "words",
    autoCorrect: "off",
    spellCheck: false,
    maxLength: MAX.name,
  },
  student: {
    type: "text",
    autoComplete: "off",
    autoCapitalize: "words",
    autoCorrect: "off",
    spellCheck: false,
    maxLength: MAX.student,
  },
  phone: PHONE_INPUT,
};

/** The account's first name when a seat can hold it. One it cannot (a digit in it) would be refused at every
 *  step with nothing on the page to put right, so then the form asks. */
export const knownName = (me: { firstName: string }): string =>
  okName(me.firstName) && me.firstName.length <= MAX.student ? me.firstName : "";
/** And its full name, for a parent's own seat. */
export const fullName = (me: { fullName: string }): string =>
  okName(me.fullName) && me.fullName.length <= MAX.name ? me.fullName.trim() : "";
