"use client";

// Changing child: every child's own character in one piece of glass, in the middle of the top of every
// page (founder, 2026-12-30). The open child's name stands beside their face, and the lens springs to the one
// chosen. A family with one child has nothing to change, so nothing is drawn. More faces than one line holds
// go on in a second, still in the middle, so no child is ever out of sight.
import { motion } from "framer-motion";
import { Dressed } from "@/app/dashboard/student/_portal/accessories";
import type { Equipped } from "@/app/dashboard/student/_portal/equipped";
import { POP, SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import type { ChildLite } from "@/lib/parent/view";
import { useParent } from "./context";
import styles from "./styles";

const lookOf = (c: ChildLite) => (c.look ?? { face: "fox", outfit: {} }) as Equipped;
const twice = (all: readonly string[]) => new Set(all).size < all.length;

export function ChildSwitch({ onPick }: { onPick: (id: string) => void }) {
  const { data, child, still } = useParent();
  const all = data.children;
  if (!child || all.length < 2) return null;
  // two children who look the same (every student starts as the fox) are told apart by name
  const named = twice(all.map((c) => lookOf(c).face));
  const full = twice(all.map((c) => c.firstName));
  return (
    <div className={styles.switch} role="tablist" aria-label="Your students">
      {all.map((c) => {
        const on = c.id === child.id;
        const name = full ? c.name : c.firstName;
        return (
          <motion.button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={on}
            aria-label={name}
            title={name}
            className={styles.switchItem}
            whileTap={{ scale: still ? 1 : 0.94 }}
            transition={POP}
            onClick={() => !on && onPick(c.id)}
          >
            {on && (
              <motion.span
                layoutId="kp-child-lens"
                className={styles.switchLens}
                transition={still ? STILL : SLIDE}
              />
            )}
            <span className={styles.switchFace} aria-hidden="true">
              <Dressed {...lookOf(c)} size={36} />
            </span>
            {(on || named) && <span className={styles.switchName}>{name}</span>}
          </motion.button>
        );
      })}
    </div>
  );
}
