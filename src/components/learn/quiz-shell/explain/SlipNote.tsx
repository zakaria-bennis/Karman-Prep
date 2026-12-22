"use client";
// Where a wrong choice goes wrong, on the choice itself: a few words, and the whole reason while the
// full steps are open. Nothing on the right choice, and nothing before the answer is graded.
import { motion } from "framer-motion";
import type { Slip } from "@/lib/explanations/view";
import MathText from "../../MathText";
import { raisePowers } from "@/lib/quiz/tidy-math";
import { useShellMotion } from "../motion";
import { useExplained } from "./explained";
import styles from "./slip.module.css";

export function SlipNote({ slip }: { slip: Slip | undefined }) {
  const { reduced } = useShellMotion();
  const open = useExplained()?.open ?? false;
  if (!slip) return null;
  const text = open ? slip.full : slip.few;
  return (
    <motion.span
      key={text}
      className={styles.slip}
      data-slip=""
      initial={reduced ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: open ? 0 : 0.3, ease: [0.16, 1, 0.3, 1] }}
    >
      <MathText text={raisePowers(text)} />
    </motion.span>
  );
}
