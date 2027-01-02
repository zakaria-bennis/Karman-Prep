// A number that changes (a timer, a score, a price, a count) and holds still: every digit is as wide as the others,
// and it has the room of its longest value from the first moment, with the digits at the right of that room. Nothing
// beside it moves when 9:59 becomes 10:00 (founder, 2027-01-02: "so things don't act so jittery, or like a timer").
//
//   <Digits value="9:59" longest="10:00" />
//   <Digits value={score} longest={1600} boxed />
//
// `boxed`: each digit stands in its own box as wide as the font's widest digit. Only for a font that has no equal
// digits: Fredoka, Fraunces, Anton, Caveat. Hanken Grotesk, Nunito and Young Serif have them; leave it out there.
// It takes the size, weight, color and font of the words around it, and no script runs for it.
import s from "./digits.module.css";

/** One character in its own room. The widths are all in the style sheet: nothing is measured here. */
const Box = ({ char, empty }: { char: string; empty?: boolean }) =>
  /\d/.test(char) ? (
    <i className={s.box}>{!empty && <span>{char}</span>}</i>
  ) : empty ? (
    <i className={s.mark} data-mark={char} />
  ) : (
    <span className={s.plain}>{char}</span>
  );

export function Digits({
  value,
  longest,
  boxed,
  className = "",
}: {
  value: string | number;
  /** The longest value it will ever show, written as it will be shown ("10:00", "1,600", "100%"). */
  longest?: string | number;
  boxed?: boolean;
  className?: string;
}) {
  const now = String(value);
  const room = longest === undefined ? undefined : String(longest);
  if (!boxed)
    return (
      <span className={`${s.digits} ${className}`} data-room={room}>
        <span>{now}</span>
      </span>
    );
  return (
    <span className={`${s.digits} ${className}`}>
      <span className="sr-only">{now}</span>
      <span aria-hidden="true">
        {[...now].map((char, i) => (
          // counted from the right, so the minutes stay the minutes when an hour comes before them
          <Box key={now.length - i} char={char} />
        ))}
      </span>
      {room !== undefined && (
        <span className={s.room} aria-hidden="true">
          {[...room].map((char, i) => (
            <Box key={i} char={char} empty />
          ))}
        </span>
      )}
    </span>
  );
}
