"use client";

// Private is paid and there is no tutor yet (founder, 2026-12-30): "Matching you with a tutor", when the call is,
// or the way to pick its time. First on Home, and on the page of a parent whose student has not joined yet.
import { glass, kit } from "@/components/portal-kit/kit";
import { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import { useParent } from "./context";
import styles from "./styles";

const W = PRIVATE_ORDER.wait;

export function TutorWaits() {
  const { wait } = useParent().data;
  if (!wait) return null;
  return (
    <section className={`${glass} ${styles.waits}`} aria-label={W.title}>
      <div>
        <h2>{W.title}</h2>
        {wait.line && <p>{wait.line}</p>}
      </div>
      {wait.pick ? (
        <a className={kit.go} href="/call?paid=1">
          {W.pick}
        </a>
      ) : (
        wait.mine && (
          <a className={kit.quiet} href="/call?c=mine">
            {W.change}
          </a>
        )
      )}
    </section>
  );
}
