// Small numbers in words, for the marketing pages: "five live classes", "Eight weeks".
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
export const numberWord = (n: number) => WORDS[n] ?? WORDS_TEENS[n - 11] ?? String(n);
/** 1 -> "one month", 3 -> "three months". */
export const monthsInWords = (n: number) => `${numberWord(n)} month${n === 1 ? "" : "s"}`;
/** 5 -> "Five", for the start of a sentence. */
export const NumberWord = (n: number) =>
  numberWord(n).charAt(0).toUpperCase() + numberWord(n).slice(1);
