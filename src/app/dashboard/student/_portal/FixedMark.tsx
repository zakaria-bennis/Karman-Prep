// What a mistake that was answered right since wears: a check, or the word.
import styles from "./fixedMark.module.css";

export const Check = ({ size = 20 }: { size?: number }) => (
  <svg className={styles.check} viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">
    <circle cx="10" cy="10" r="9" />
    <path d="M6 10.300l2.700 2.700L14 7.500" />
  </svg>
);

export const Fixed = () => <span className={styles.fixed}>Fixed</span>;
