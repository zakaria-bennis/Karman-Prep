// Where an open chat stands. At the newest message it stays there as messages, photos and the typing dots come,
// and as its box grows or shrinks (the phone's keyboard, a longer message being written); scrolled up to read, it
// stays at the message being read, whatever comes in above or below, until they write themselves. Near the top the
// earlier messages are read, until there are none.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { chat } from "./chatStore";

/** Near enough to the end to be at it, and to the top to read on. */
const END = 80;
const TOP = 160;
/** After a read that failed, before the next. */
const AGAIN_MS = 5000;

export function useChatScroll(
  flow: RefObject<HTMLDivElement | null>,
  at: {
    /** The chat, and its first and last messages. */
    id: string;
    first?: string;
    last?: string;
    /** The last one is the person's own, on its way. */
    sending: boolean;
    /** Changes when the chat may have grown by other than a message. */
    stir: string;
    /** There are earlier messages than the first one here. */
    more: boolean;
  }
) {
  const atEnd = useRef(true);
  const top = useRef(0);
  /** Scrolled up: the first message in view, and how far down the box it stands. */
  const held = useRef<{ el: Element; y: number } | null>(null);
  const [reading, setReading] = useState(false);
  const busy = useRef(false);

  const down = (el: Element) =>
    el.getBoundingClientRect().top - flow.current!.getBoundingClientRect().top;
  const hold = () => {
    const rows = flow.current!.querySelectorAll("[data-msg]");
    // the first that begins in view: there can be thousands, and they stand in order
    let from = 0;
    let to = rows.length - 1;
    while (from < to) {
      const mid = (from + to) >> 1;
      if (down(rows[mid]!) < 0) from = mid + 1;
      else to = mid;
    }
    const el = rows[from];
    held.current = el ? { el, y: down(el) } : null;
  };
  /** Puts the chat back where it stood. The browser does none of this itself (chat.module.css, overflow-anchor):
   *  Safari can't, and where it can the two would both move it. */
  const stay = () => {
    const box = flow.current;
    if (!box) return;
    if (atEnd.current) box.scrollTop = box.scrollHeight;
    else if (held.current?.el.isConnected) {
      // moved by the reader since, and not yet heard of: that is theirs to keep
      const moved = box.scrollTop - top.current;
      const off = down(held.current.el) - (held.current.y - moved);
      if (off) box.scrollTop += off;
    }
    top.current = box.scrollTop;
    if (!atEnd.current) hold();
  };
  const readOn = async () => {
    const box = flow.current;
    if (!box || !at.more || busy.current || box.scrollTop >= TOP) return;
    busy.current = true;
    setReading(true);
    if (!(await chat.earlier(at.id))) await new Promise((go) => setTimeout(go, AGAIN_MS));
    busy.current = false;
    setReading(false);
  };

  useLayoutEffect(() => {
    atEnd.current = true;
  }, [at.id]);
  useLayoutEffect(() => {
    if (at.sending) atEnd.current = true;
    stay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.id, at.first, at.last, at.sending, at.stir, at.more, reading]);
  // without a scroll: a chat too short to have one, or one still at the top after a read
  useEffect(() => {
    if (!reading) void readOn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.id, at.first, at.more, reading]);
  useEffect(() => {
    if (!flow.current || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(stay);
    watch.observe(flow.current);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return {
    /** Earlier messages are on their way. */
    reading,
    onScroll: () => {
      const box = flow.current;
      if (!box) return;
      // only a move up leaves the end: the next photo may have made the chat longer before this is heard
      if (box.scrollHeight - box.clientHeight - box.scrollTop < END) atEnd.current = true;
      else if (box.scrollTop < top.current) atEnd.current = false;
      top.current = box.scrollTop;
      if (!atEnd.current) hold();
      void readOn();
    },
    /** A photo takes its room only once it is there. */
    onPhoto: stay,
  };
}
