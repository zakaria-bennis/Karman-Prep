// The phone's keyboard lies over the page (an iPhone's always, and Chrome's): the window keeps its height and only
// what is seen of it gets shorter, so the open chat's box and its newest messages stood under the keyboard. While a
// chat is being written in, the chat is as tall as what is seen (chat.module.css, data-typing).
import { useEffect, type RefObject } from "react";
import styles from "./chat.module.css";

/** More than this much of the window covered is a keyboard, not a browser's own bar folding away. */
const KEYBOARD = 120;

export function useChatKeyboard(chat: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const follow = () => {
      const box = chat.current;
      if (!box) return;
      const field = document.activeElement;
      const typing =
        field !== null &&
        box.contains(field) &&
        field.matches("textarea, input:not([type=file])") &&
        // zoomed in by two fingers, less is seen too: that is no keyboard
        window.innerHeight - seen.height * seen.scale > KEYBOARD;
      if (!typing) {
        box.removeAttribute("data-typing");
        return;
      }
      const flow = box.querySelector<HTMLElement>(`.${styles.flow}`);
      const atEnd = flow && flow.scrollHeight - flow.clientHeight - flow.scrollTop < 80;
      box.style.setProperty("--seen-h", `${Math.round(seen.height)}px`);
      box.setAttribute("data-typing", "");
      // the browser had moved the page up to show the field: all of the chat is in view without that now
      if (seen.offsetTop > 0 || window.scrollY > 0)
        window.scrollTo({ top: 0, behavior: "instant" });
      if (flow && atEnd) flow.scrollTop = flow.scrollHeight;
    };
    seen.addEventListener("resize", follow);
    seen.addEventListener("scroll", follow);
    document.addEventListener("focusin", follow);
    return () => {
      seen.removeEventListener("resize", follow);
      seen.removeEventListener("scroll", follow);
      document.removeEventListener("focusin", follow);
    };
  }, [chat]);
}
