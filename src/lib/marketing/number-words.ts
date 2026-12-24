/** Numbers as words, for the marketing copy. */
const WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
const WORDS_TEENS = [
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
];
/** 5 -> "five"; numbers past eighteen stay as digits. */
export const w = (n: number) => WORDS[n] ?? WORDS_TEENS[n - 11] ?? String(n);
/** 5 -> "Five". */
export const W = (n: number) => w(n).charAt(0).toUpperCase() + w(n).slice(1);
