/** A whole number in the true middle of its badge or disc. Every figure is as wide as the others, but the
 *  1 stands to the left in its box, so a badge that centers the box shows it off to one side. The nudge is
 *  measured on Hanken Grotesk at 700 and 750 (founder, 2026-12-23: "center every number"). */
const LEADING_1 = -0.03;
const CLOSING_1 = 0.066;

export function numeralNudge(n: number): number {
  const figures = String(n);
  return (figures.startsWith("1") ? LEADING_1 : 0) + (figures.endsWith("1") ? CLOSING_1 : 0);
}

export function Numeral({ n }: { n: number }) {
  return (
    <span style={{ display: "block", transform: `translateX(${numeralNudge(n).toFixed(3)}em)` }}>
      {n}
    </span>
  );
}
