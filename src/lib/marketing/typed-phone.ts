// A phone number set out in its field while it is typed (lead-rules.ts, formatPhone), with the cursor left
// where it was: a plain change of the field's text would send it to the end. Every phone field uses both
// halves: PHONE_INPUT on the input, tidyPhone first in its onChange.
import { formatPhone } from "./lead-rules";

/** What a phone field carries. It holds a number pasted with its country code and spaces. */
export const PHONE_INPUT = {
  type: "tel",
  inputMode: "tel",
  autoComplete: "tel",
  maxLength: 24,
} as const;

const digits = (s: string) => s.replace(/\D/g, "");

/** Whether the last press only took out one of our own marks, the ")" or "-" at `at`: put back, the number
 *  is just as this file writes it. */
const tookMark = (v: string, at: number) =>
  ["(", ")", " ", "-"].some((mark) => {
    const before = v.slice(0, at) + mark + v.slice(at);
    return formatPhone(before) === before;
  });

/** Sets out the number in this field and returns it. */
export function tidyPhone(field: HTMLInputElement, event?: Event): string {
  const { inputType: press, isComposing } = (event ?? {}) as Partial<InputEvent>;
  if (isComposing) return field.value;
  let typed = field.value;
  let at = field.selectionStart ?? typed.length;
  // deleting over a mark takes the digit beyond it, or the mark would only come back and stop the way
  if (press === "deleteContentBackward" && tookMark(typed, at)) {
    const kept = typed.slice(0, at).replace(/\d\D*$/, "");
    typed = kept + typed.slice(at);
    at = kept.length;
  } else if (press === "deleteContentForward" && tookMark(typed, at)) {
    typed = typed.slice(0, at) + typed.slice(at).replace(/^\D*\d/, "");
  }
  const phone = formatPhone(typed);
  if (phone === field.value) return phone;

  // the cursor stays behind the digit it stood behind; at the end, it stays at the end
  let left = digits(typed.slice(0, at)).length;
  if (digits(typed).startsWith("1") && !digits(phone).startsWith("1")) left--; // the American 1 is not shown
  let to = phone.length;
  if (at < typed.length) {
    to = phone.startsWith("+") ? 1 : 0;
    for (; left > 0 && to < phone.length; to++) if (/\d/.test(phone[to])) left--;
  }
  field.value = phone;
  if (field === document.activeElement) field.setSelectionRange(to, to);
  return phone;
}
