"use client";

// A phone's keyboard on the pages where somebody signs up or pays. The keyboard covers the lower half of the
// screen, and the phone itself only brings back the field: the button, and what is wrong with the answer, stayed
// under the keys. While the keyboard is up this keeps the field, its error and its button in what is left of the
// screen, and the keyboard's own return key says what it does. Mounted once by each of those pages' layouts.
import { useEffect } from "react";
import "./phone-keys.css";

const TYPED =
  'input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="file"], [type="button"], [type="submit"])';
/** What a field is drawn in: its pill, with its name. */
const AROUND = ".cl-formField, .cl-otpCodeField, .rs-field, .co-code, label";
const GO = '.cl-formButtonPrimary, button[type="submit"]';
const WRONG = '[role="alert"], .cl-formFieldErrorText, .cl-otpCodeFieldErrorText';
/** Less than this is the browser's own bar going away, not a keyboard. */
const KEYS = 120;
const EDGE = 12;
/** The top bar's height on a phone. */
const BAR = 84;

/** The step a field belongs to, with its button and what is said of the answer. Clerk's code step has no form. */
const stepOf = (field: Element) =>
  field.closest("form")?.parentElement ??
  field.closest(".cl-main") ??
  field.closest(".co-part") ??
  field.closest(AROUND)?.parentElement ??
  field;
const shown = (el: Element) => el.getClientRects().length > 0;

/** "Next" while another empty field follows in the same form, "Go" on the last one. Clerk's fields take it here too. */
function nameReturnKey(field: HTMLInputElement) {
  if (field.hasAttribute("enterkeyhint") && !field.dataset.returnKey) return;
  const form = field.closest("form");
  const fields = form
    ? [...form.querySelectorAll<HTMLInputElement>(TYPED)].filter((f) => shown(f) && f.tabIndex >= 0)
    : [];
  const more = fields.slice(fields.indexOf(field) + 1).some((f) => !f.value);
  field.dataset.returnKey = "";
  // on the payment page the phone number stands on its own, with the card still to come: "Done" puts the keys away
  field.enterKeyHint = more ? "next" : form || field.closest(".cl-main") ? "go" : "done";
}

/** How far to scroll so that `top` to `bottom` lies between the two edges; 0 when it already does. */
export function toView(top: number, bottom: number, from: number, to: number): number {
  if (top >= from && bottom <= to) return 0;
  // as little as will do: the button just above the keys, what stands over the field still in view
  return bottom - top > to - from || top < from ? top - from : bottom - to;
}

export function PhoneKeys() {
  useEffect(() => {
    const view = window.visualViewport;
    // a laptop has no keyboard to draw: a window made shorter by hand is not one
    if (!view || !window.matchMedia("(pointer: coarse)").matches) return;
    const root = document.documentElement;
    const phone = window.matchMedia("(max-width: 640px)");
    const ac = new AbortController();
    const on = { signal: ac.signal };
    let full = 0;
    let wide = 0;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const typing = () => {
      const at = document.activeElement;
      return at instanceof HTMLInputElement && at.matches(TYPED) ? at : null;
    };

    const place = () => {
      const field = typing();
      if (!field || root.dataset.keys === undefined) return;
      const around = field.closest(AROUND) ?? field;
      const top = around.getBoundingClientRect().top;
      const field0 = field.getBoundingClientRect().bottom;
      const from = view.offsetTop + EDGE;
      const to = view.offsetTop + view.height - EDGE;
      const ends = [...stepOf(field).querySelectorAll<HTMLElement>(`${GO}, ${WRONG}`)]
        .filter((el) => shown(el) && el.textContent?.trim())
        .map((el) => el.getBoundingClientRect().bottom)
        .filter((bottom) => bottom > field0)
        .sort((a, b) => b - a);
      // the button if field and button both fit, else the error, else the field on its own
      const end = ends.find((bottom) => bottom - top <= to - from) ?? field0;
      const by = toView(top, end, from, to);
      if (Math.abs(by) > 1) window.scrollBy({ top: by, behavior: "instant" });
    };
    /** Once as the keys arrive, and once more when the phone has finished its own scroll to the field. */
    const soon = () => {
      timers.forEach(clearTimeout);
      timers = [setTimeout(place, 40), setTimeout(place, 340)];
    };

    const measure = () => {
      // pinched in on something: the small view is the visitor's own doing
      if (view.scale > 1.01) return;
      if (view.width !== wide) [wide, full] = [view.width, 0];
      full = Math.max(full, view.height, window.innerHeight);
      const keys = full - view.height;
      if (keys > KEYS && typing()) {
        root.style.setProperty("--keys", `${Math.round(keys)}px`);
        root.dataset.keys = "";
        soon();
      } else if (keys <= KEYS) {
        delete root.dataset.keys;
        root.style.removeProperty("--keys");
      }
    };

    // an error or a list of rules that opens moves the button: followed while the keys are up
    const grown = new ResizeObserver(() => {
      if (root.dataset.keys !== undefined) soon();
    });
    let watched: Element | null = null;
    document.addEventListener(
      "focusin",
      (e) => {
        const field = e.target;
        // a new step with nothing to type starts at its heading: the last one may have been scrolled far down
        if (field instanceof HTMLHeadingElement && phone.matches) {
          const { top } = field.getBoundingClientRect();
          if (top < BAR || top > view.height) window.scrollTo({ top: 0, behavior: "instant" });
          return;
        }
        if (!(field instanceof HTMLInputElement) || !field.matches(TYPED)) return;
        nameReturnKey(field);
        const step = stepOf(field);
        if (step !== watched) {
          grown.disconnect();
          grown.observe(step);
          watched = step;
        }
        measure();
      },
      on
    );
    view.addEventListener("resize", measure, on);
    measure();
    return () => {
      ac.abort();
      grown.disconnect();
      timers.forEach(clearTimeout);
      delete root.dataset.keys;
      root.style.removeProperty("--keys");
    };
  }, []);
  return null;
}
