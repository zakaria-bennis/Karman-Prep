// The question's math, set as the quiz sets it but without the quiz's math engine: every piece here is a
// letter, a number or a short equation. Letters lean, digits stand, a minus is a real minus.
export function Maths({ text }: { text: string }) {
  return text.split(/\\\((.*?)\\\)/).map((piece, i) =>
    i % 2 ? (
      <span className="ftm" key={i}>
        {piece
          .replace(/-/g, "−")
          .replace(/(\S)([=−])(?=\S)/g, "$1 $2 ")
          .split(/([a-z])/)
          .map((c, k) => (/^[a-z]$/.test(c) ? <i key={k}>{c}</i> : c))}
      </span>
    ) : (
      piece
    )
  );
}
