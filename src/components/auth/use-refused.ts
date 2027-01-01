"use client";

// A password found in a leak, on Get started and on the page for a new password: Clerk says so, and a moment later
// takes it away for "meets all the requirements". The reason stays until the password is changed: drawn under the field
// (data-refused, cabin-fields.css), and returned for a screen reader.
import { useEffect, useState, type RefObject } from "react";

/** Where a password is made. The new-password step has no name of its own, only a second field for the same one. */
const AT =
  ":is(.cl-signUp-start, .cl-form:has(.cl-formField__confirmPassword)) .cl-formField__password";

export function useRefused(form: RefObject<HTMLElement | null>): string {
  const [refused, setRefused] = useState("");
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    /** Why the password before this one was refused: it stands in Clerk's field while the next is typed and sent. */
    let old = "";
    let sent = false;
    let busy = false;
    const keep = new MutationObserver(() => {
      const field = root.querySelector<HTMLElement>(AT);
      if (!field) {
        old = "";
        return setRefused("");
      }
      // Clerk ties its "meets all the requirements" to the field again: a screen reader hears why it was refused
      const input = field.dataset.refused && field.querySelector("input");
      if (input && input.getAttribute("aria-describedby") !== "cb-refused")
        input.setAttribute("aria-describedby", "cb-refused");
      if (input && input.getAttribute("aria-invalid") !== "true")
        input.setAttribute("aria-invalid", "true");
      // answered: words that stand there now are about the password just sent, also when they are the same as before
      if (root.querySelector(".cl-spinner")) busy = sent;
      else if (busy) {
        busy = sent = false;
        old = "";
      }
      const said = field.querySelector(".cl-formFieldErrorText")?.textContent;
      if (!said) old = "";
      // the rules' own sentence comes late, about a password already changed: the list beside it says that
      if (!said || said === old || /must contain/i.test(said)) return;
      if (field.dataset.refused === said) return;
      field.dataset.refused = said;
      // the same words twice are two different ones to a screen reader
      setRefused((was) => (was === said ? `${said}\u00a0` : said));
      requestAnimationFrame(() => field.scrollIntoView?.({ block: "nearest" }));
    });
    const typed = (e: Event) => {
      const field = (e.target as HTMLElement).closest<HTMLElement>(AT);
      if (!field?.dataset.refused) return;
      old = field.dataset.refused;
      delete field.dataset.refused;
      setRefused("");
      const input = field.querySelector("input");
      input?.removeAttribute("aria-describedby");
      input?.setAttribute("aria-invalid", "false");
    };
    keep.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ["aria-describedby", "aria-invalid"],
    });
    const again = () => void (sent = true);
    root.addEventListener("input", typed);
    root.addEventListener("submit", again, true);
    return () => {
      keep.disconnect();
      root.removeEventListener("input", typed);
      root.removeEventListener("submit", again, true);
    };
  }, [form]);
  return refused;
}
