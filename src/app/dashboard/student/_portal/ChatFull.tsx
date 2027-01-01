import styles from "./chat.module.css";

/** Over the box of a chat, once it takes no more letters: here and in a tutor's chat with a parent. */
export const FullWords = ({ words, max }: { words: string; max: number }) =>
  words.length < max ? null : (
    <p className={styles.hours} role="status">
      That&rsquo;s the most one message can hold ({max.toLocaleString("en-US")} characters). Send
      the rest in another.
    </p>
  );
