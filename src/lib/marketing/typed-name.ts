// A name tidied in its field while it is typed (lead-rules.ts, cleanName), with the cursor left where it was:
// a plain change of the field's text would send it to the end.
import { cleanName } from "./lead-rules";

/** Tidies the name in this field and returns it. While an accent is being composed (Option and e, then e, on a
 *  Mac) the half-made letter is left alone: call again from onCompositionEnd. */
export function tidyName(field: HTMLInputElement, event?: Event): string {
  if ((event as InputEvent | undefined)?.isComposing) return field.value;
  const name = cleanName(field.value);
  if (name === field.value) return name;
  const at = cleanName(field.value.slice(0, field.selectionStart ?? undefined)).length;
  field.value = name;
  if (field === document.activeElement) field.setSelectionRange(at, at);
  return name;
}
