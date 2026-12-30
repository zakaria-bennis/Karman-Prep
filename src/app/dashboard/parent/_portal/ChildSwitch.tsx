"use client";

// Changing child: the children's names at the top of every page (founder, 2026-12-30), on the glass of the
// phone's bottom bar and with its selector, which slides to the name that was pressed the moment it is
// pressed. On a phone the bar is as wide as the bottom one, in equal shares; on a desktop it is only as wide as
// the names, in the middle. A name too long for its share takes a second line or a little more room, and names
// that one line cannot hold go on in the next: none is ever cut. One child has nothing to change to, so
// nothing is drawn.
import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { POP, SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useParent } from "./context";
import styles from "./styles";

type Place = { x: number; y: number; width: number; height: number };

export function ChildSwitch({
  onPick,
  pending,
}: {
  onPick: (id: string) => void;
  /** The pressed child's page is on its way. */
  pending: boolean;
}) {
  const { data, child, still } = useParent();
  const all = data.children;
  const [pressed, setPressed] = useState<string | null>(null);
  useEffect(() => {
    if (!pending) setPressed(null);
  }, [pending]);
  const open = (pending && pressed) || child?.id;

  // the selector stands under the chosen name: a press slides it there, and a page that changes size does not
  const tray = useRef<HTMLDivElement>(null);
  const [lens, setLens] = useState<{ at: Place; slide: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = tray.current;
    if (!el) return;
    const place = (slide: boolean) => {
      const name = el.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!name) return;
      const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = name;
      setLens((was) => {
        const at = { x, y, width, height };
        const same = was && (Object.keys(at) as (keyof Place)[]).every((k) => was.at[k] === at[k]);
        return same ? was : { at, slide: slide && !!was };
      });
    };
    place(true);
    const sized = new ResizeObserver(() => place(false));
    sized.observe(el);
    return () => sized.disconnect();
  }, [open]);

  if (!child || all.length < 2) return null;
  // two children with one first name are told apart by the whole name
  const full = new Set(all.map((c) => c.firstName)).size < all.length;
  return (
    <div
      ref={tray}
      className={`${shell.names} ${styles.switch}`}
      role="tablist"
      aria-label="Your students"
    >
      {lens && (
        <motion.span
          className={shell.lens}
          aria-hidden="true"
          initial={false}
          animate={lens.at}
          transition={still || !lens.slide ? STILL : SLIDE}
        />
      )}
      {all.map((c) => (
        <motion.button
          key={c.id}
          type="button"
          role="tab"
          aria-selected={c.id === open}
          className={styles.switchItem}
          whileTap={{ scale: still ? 1 : 0.94 }}
          transition={POP}
          onClick={() => {
            if (c.id === open) return;
            setPressed(c.id);
            onPick(c.id);
          }}
        >
          <span>{full ? c.name : c.firstName}</span>
        </motion.button>
      ))}
    </div>
  );
}
