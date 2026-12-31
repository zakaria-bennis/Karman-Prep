// The free-call form's words (site-copy.ts sections 32 and 36), for every page that shows the form: Private
// tutoring, /call and the plan-finder. Kept apart from the page's sections, so those pages load none of them.
import { section, SITE } from "@/lib/marketing/site-copy";
import type { CallWords } from "./CallForm";

/** The day-and-time picker's words. */
function slotWords() {
  const book = section(32);
  return {
    pickDay: book["pick day"],
    pickTime: book["pick time"],
    earlier: book.earlier,
    later: book.later,
    none: book.none,
  };
}

/** The call form's words, shared with the booking page (/call). */
export function callWords(): CallWords {
  const close = section(36);
  return {
    ...slotWords(),
    first: close["form first"],
    last: close["form last"],
    phone: close["form phone"],
    email: close["form email"],
    button: close["form button"],
    sending: SITE["form sending"],
    done: close["form done"],
    home: close["form home"],
    change: close["form change"],
    kept: {
      move: close["kept move"],
      cancel: close["kept cancel"],
      sure: close["kept sure"],
      keep: close["kept keep"],
      canceled: close["kept canceled"],
      gone: close["kept gone"],
      trouble: close["kept trouble"],
      again: close["kept again"],
    },
    errors: {
      first: SITE["form error your name"],
      last: SITE["form error your name"],
      phone: SITE["form error phone"],
      email: SITE["form error email"],
      slot: SITE["form error slot"],
      taken: close["form taken"],
      held: close["form held"],
      many: close["form many"],
      server: SITE["form error server"],
      network: SITE["form error network"],
    },
  };
}
