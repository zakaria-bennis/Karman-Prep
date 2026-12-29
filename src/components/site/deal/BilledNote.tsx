// What a term of Pro is billed, with what the same time costs paid by the month crossed out before it:
// "billed $297 $199 every 3 months". On the plan cards and on the page a parent pays from.
import type { PriceTerm } from "./pricing-data";

export function BilledNote({
  t,
  unseen,
}: {
  t: Pick<PriceTerm, "note" | "total" | "byMonth">;
  /** The class that hides words from sight and keeps them for a screen reader. */
  unseen: string;
}) {
  if (!t.byMonth) return t.note;
  const at = t.note.indexOf(t.total);
  return (
    <>
      {t.note.slice(0, at)}
      <s aria-hidden="true">{t.byMonth.price}</s> {t.note.slice(at)}
      <span className={unseen}>. {t.byMonth.said}</span>
    </>
  );
}
