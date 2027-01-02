// A chat by the keyboard. Its messages are one Tab stop: the last one, or the one last stood on. Up, Down, Home and
// End go between them, Enter opens a message's reactions and Reply, and Escape closes them. Focus is never left on
// something that has gone.
import { useLayoutEffect, useState, type KeyboardEvent, type RefObject } from "react";
import { FIRST } from "./ChatEmoji";

const TO: Record<string, (at: number, last: number) => number> = {
  ArrowUp: (at) => at - 1,
  ArrowDown: (at) => at + 1,
  Home: () => 0,
  End: (_, last) => last,
};
/** The message something is in, as it is pressed. */
const messageOf = (el: Element) => el.closest("[data-msg]")?.querySelector("button");

export function useChatKeys(
  flow: RefObject<HTMLDivElement | null>,
  {
    ids,
    picked,
    more,
    onClose,
  }: {
    /** The messages, in order. */
    ids: string[];
    /** The one whose reactions are open, and whether all twenty are. */
    picked: string | null;
    more: boolean;
    onClose: () => void;
  }
) {
  const [on, setOn] = useState<string | null>(null);

  // the reactions stand over their message, or under it where the top of the chat would cut them off
  useLayoutEffect(() => {
    const bar = picked && flow.current?.querySelector<HTMLElement>("[data-picker]");
    if (!bar) return;
    const over = bar.parentElement!.getBoundingClientRect().top - bar.offsetHeight - 6;
    bar.toggleAttribute("data-under", over < flow.current!.getBoundingClientRect().top);
    bar.scrollIntoView?.({ block: "nearest" });
    // the button that opened the rest has gone: on to the first of them
    if (more) bar.querySelectorAll("button")[FIRST.length]?.focus({ preventScroll: true });
  }, [flow, picked, more]);

  return {
    /** The message Tab comes to. */
    stop: on !== null && ids.includes(on) ? on : ids.at(-1),
    stand: setOn,
    /** Back to the message whose reactions were used. */
    back: (from: Element) => messageOf(from)?.focus({ preventScroll: true }),
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
      const from = e.target as Element;
      const message = messageOf(from);
      if (!message) return;
      if (e.key === "Escape" && picked) {
        e.stopPropagation();
        onClose();
        message.focus({ preventScroll: true });
        return;
      }
      const to = TO[e.key];
      if (!to || from !== message) return;
      e.preventDefault();
      const all = [...flow.current!.querySelectorAll("[data-msg]")];
      const next = all[to(all.indexOf(message.closest("[data-msg]")!), all.length - 1)];
      next?.querySelector("button")?.focus();
    },
  };
}
