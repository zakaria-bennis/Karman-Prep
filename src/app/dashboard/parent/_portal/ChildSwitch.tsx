"use client";

// Home's title is the open child's name. With more than one child it is a switch: one piece of
// glass, a name for each, and the lens springs to the one chosen (a springy left-to-right switch,
// which the founder likes). With one child it is simply their name.
import { motion } from "framer-motion";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { POP, SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useParent } from "./context";
import styles from "./styles";

export function ChildSwitch({ onPick }: { onPick: (id: string) => void }) {
  const { data, child, still } = useParent();
  if (!child) return null;
  if (data.children.length < 2)
    return (
      <h1 className={shell.title} key={child.id}>
        {child.firstName}
      </h1>
    );
  return (
    <div className={styles.switch} role="tablist" aria-label="Your students">
      <h1 className={styles.hidden}>{child.firstName}</h1>
      {data.children.map((c) => {
        const on = c.id === child.id;
        return (
          <motion.button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={on}
            className={styles.switchItem}
            whileTap={still ? undefined : { scale: 0.94 }}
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
            <span>{c.firstName}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
