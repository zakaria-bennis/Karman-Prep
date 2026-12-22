"use client";
// Where a wrong choice goes wrong, on the choice itself. A student who was right is shown none of them,
// and one who was not is shown their own, unless the explanation says it to them in full (ShortView); the
// others' come when they ask for them (founder, 2026-12-22). Nothing on the right choice, and nothing
// before the answer is graded.
import { motion } from "framer-motion";
import type { Slip } from "@/lib/explanations/view";
import MathText from "../../MathText";
import { raisePowers } from "@/lib/quiz/tidy-math";
import { useShellMotion } from "../motion";
import { useExplained } from "./explained";
import styles from "./slip.module.css";

export function SlipNote({ slip, letter }: { slip: Slip | undefined; letter: string }) {
  const { reduced } = useShellMotion();
  const explained = useExplained();
  const others = explained?.others ?? false;
  const own = explained?.mine === letter && !explained.view.missed[letter];
  if (!slip || !(others || own)) return null;
  const text = others ? slip.full : slip.few;
  return (
    <motion.span
      key={text}
      className={styles.slip}
      data-slip=""
      initial={reduced ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: others ? 0 : 0.3, ease: [0.16, 1, 0.3, 1] }}
    >
      <MathText text={raisePowers(text)} />
    </motion.span>
  );
}
