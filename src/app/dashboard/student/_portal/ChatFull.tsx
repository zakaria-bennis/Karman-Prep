import styles from "./chat.module.css";

/** More than one message can hold: it stays in the box whole, and is sent once it fits. */
export const isTooLong = (words: string, max: number) => words.trim().length > max;

/** Over the box of a chat, while it holds more than can be sent: here and in a tutor's chat with a parent. */
export const TooLong = ({ words, max }: { words: string; max: number }) =>
  !isTooLong(words, max) ? null : (
    <p className={styles.hours} role="status">
      {tooMany(words.trim().length - max)} too long. One message can hold{" "}
      {max.toLocaleString("en-US")}.
    </p>
  );
const tooMany = (n: number) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? "character" : "characters"}`;
