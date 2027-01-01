// Where an open chat stands. At the newest message it stays there as messages, photos and the typing dots come;
// scrolled up to read, it stays where it is, until they write themselves.
import { useLayoutEffect, useRef, type RefObject } from "react";

/** Near enough to the end to be at it. */
const END = 80;

export function useChatScroll(
  flow: RefObject<HTMLDivElement | null>,
  at: {
    /** The chat, and its last message. */
    id: string;
    last?: string;
    /** That one is the person's own, on its way. */
    sending: boolean;
    /** Changes when the end of the chat may have grown by other than a message. */
    stir: string;
  }
) {
  const atEnd = useRef(true);
  const toEnd = () => {
    const box = flow.current;
    if (box && atEnd.current) box.scrollTop = box.scrollHeight;
  };
  useLayoutEffect(() => {
    atEnd.current = true;
  }, [at.id]);
  useLayoutEffect(() => {
    if (at.sending) atEnd.current = true;
    toEnd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.id, at.last, at.sending, at.stir]);
  return {
    onScroll: () => {
      const box = flow.current;
      if (box) atEnd.current = box.scrollHeight - box.clientHeight - box.scrollTop < END;
    },
    /** A photo takes its room only once it is there. */
    onPhoto: toEnd,
  };
}
