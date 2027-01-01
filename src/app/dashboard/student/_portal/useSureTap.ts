// Coins are spent at the second tap (Rewards' passes and glass colors): the first one asks, and after a few seconds
// without an answer the price is back. The two taps of one nervous finger are not an answer.
import { useEffect, useRef, useState } from "react";

/** How long the question stands. */
const STANDS = 5000;
/** A second press this soon after the first is the same one. */
const SAME = 450;
/** Presses this soon after something was bought belong to the hurry that bought it: they ask for no second one. */
const AFTER = 1500;

export function useSureTap<Id extends string>() {
  const [asked, setAsked] = useState<Id | null>(null);
  const at = useRef(0);
  const bought = useRef({ id: null as Id | null, at: 0 });
  useEffect(() => {
    if (asked === null) return;
    const timer = setTimeout(() => setAsked(null), STANDS);
    return () => clearTimeout(timer);
  }, [asked]);
  return {
    /** The one thing asked about now. */
    asked,
    /** A press on `id`: asks about it, or, asked already, does it. */
    tap: (id: Id, go: () => void) => {
      if (asked === id) {
        if (Date.now() - at.current < SAME) return;
        setAsked(null);
        bought.current = { id, at: Date.now() };
        return go();
      }
      if (bought.current.id === id && Date.now() - bought.current.at < AFTER) return;
      at.current = Date.now();
      setAsked(id);
    },
    /** A look somewhere else: nothing is asked any more. */
    drop: () => setAsked(null),
  };
}
