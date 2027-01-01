// Where an open chat stands. At the newest message it stays there as messages, photos and the typing dots come,
// and as its box grows or shrinks (the phone's keyboard, a longer message being written); scrolled up to read, it
// stays where it is, until they write themselves.
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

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
  const top = useRef(0);
  const toEnd = () => {
    const box = flow.current;
    if (!box || !atEnd.current) return;
    box.scrollTop = box.scrollHeight;
    top.current = box.scrollTop;
  };
  useLayoutEffect(() => {
    atEnd.current = true;
  }, [at.id]);
  useLayoutEffect(() => {
    if (at.sending) atEnd.current = true;
    toEnd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.id, at.last, at.sending, at.stir]);
  useEffect(() => {
    if (!flow.current || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(toEnd);
    watch.observe(flow.current);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return {
    onScroll: () => {
      const box = flow.current;
      if (!box) return;
      // only a move up leaves the end: the next photo may have made the chat longer before this is heard
      if (box.scrollHeight - box.clientHeight - box.scrollTop < END) atEnd.current = true;
      else if (box.scrollTop < top.current) atEnd.current = false;
      top.current = box.scrollTop;
    },
    /** A photo takes its room only once it is there. */
    onPhoto: toEnd,
  };
}
