"use client";

// A number that rolls to its new value: the old one leaves upward as the new one comes in from below
// (counting down it turns the other way). Only its transform and opacity move, and it holds still when
// motion is off.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useStill } from "@/lib/painting/useStill";
import t from "./today.module.css";

export default function Rolling({ value, say }: { value: number; say?: string }) {
  const still = useStill();
  const last = useRef(value);
  const way = value >= last.current ? 1 : -1;
  useEffect(() => {
    last.current = value;
  }, [value]);
  return (
    <span className={t.rolling}>
      <AnimatePresence initial={false} mode="popLayout" custom={way}>
        <motion.b
          key={say ?? value}
          initial={still ? false : { y: `${way * 60}%`, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={still ? { opacity: 0 } : { y: `${way * -60}%`, opacity: 0 }}
          transition={still ? STILL : { type: "spring", stiffness: 520, damping: 34 }}
        >
          {say ?? value}
        </motion.b>
      </AnimatePresence>
    </span>
  );
}
