"use client";
import { BarButton } from "../TopBar";
import { PullBulb } from "./PullBulb";
import type { Hints } from "./use-hints";
import styles from "./hints.module.css";

/** Beside Submit (founder, 2026-12-25): a bulb with a cord. After the last hint it rests, its bulb still on. */
export function HintButton({ hints }: { hints: Hints }) {
  const { open, spent, still, press } = hints;
  return (
    <BarButton
      icon={<PullBulb lit={open.length > 0} still={still} onLight={press} />}
      word="Hint"
      flow="row"
      className={spent ? styles.spent : undefined}
      aria-disabled={spent || undefined}
      aria-expanded={open.length > 0}
      aria-controls="quiz-hint"
    />
  );
}
