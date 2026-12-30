// everything here is made up
const F = "Mateo Priya Ethan Zara Noah Lena Omar Ivy Caleb Ruth Diego Hana Felix Nora Tariq June Silas Mei Hugo Aisha Leo Clara Ravi Tess Jonah Yara Owen Pilar Kofi Wren Elias Dalia Marcus Anya Theo Imani Rafael Greta Dev Lucia Amir Paige Joel Sana Victor Edith Kai Marta Isaac Leila Bruno Fern Nico Asha Simon Rosa Emil Tara Jude Vera".split(" ");
const L = "RAPCTMKBDSLGWHENFJOV";
export const names = (n: number) => F.slice(0, n).map((f, i) => (i % 7 === 3 ? `${f} ${L[i % 20]}.` : f));
/** Right answers of 10 for each student. */
const R = [6, 3, 7, 5, 8, 6, 7, 4, 9, 6, 5, 7, 8, 2, 6, 7, 10, 5, 7, 6, 4, 8, 7, 3, 9, 6, 7, 5, 8, 6, 1, 7, 6, 9, 5, 7, 8, 4, 6, 7, 10, 6, 5, 8, 7, 3, 6, 9, 7, 6, 5, 8, 7, 4, 6, 2, 9, 7, 8, 6];
export const right = (n: number) => R.slice(0, n);
export const Q = [
  "A jacket costs $80. It is marked 15% off. What is the sale price?",
  "Of 240 seeds, 180 sprouted. What percent of the seeds sprouted?",
  "A lake holds 12% less water than last year. Which expression gives its volume now?",
  "After a 20% discount, a kite costs $36. What did the kite cost before the discount?",
  "18 is 45% of what number?",
  "A choir grows from 50 singers to 62. By what percent does it grow?",
  "A price rises 25%, then falls 25%. How does the final price compare with the first?",
  "Sales tax of 8% brings a bill to $27. What was the bill before tax?",
  "A town has 800 street trees. The number grows 10% a year. How many trees are there after two years?",
  "A solution is 30% salt. How many grams of salt are in 250 grams of it?",
];
const P60 = [88, 80, 67, 33, 60, 55, 41, 47, 52, 76];
const P25 = [92, 84, 64, 36, 60, 56, 28, 44, 52, 80];
const P3 = [100, 100, 67, 0, 67, 33, 33, 67, 33, 100];
export const share = (n: number) => (n > 40 ? P60 : n > 10 ? P25 : P3);
export const skills = [
  { name: "Percentages", now: 60, before: 46 },
  { name: "Ratios and proportions", now: 48 },
  { name: "Units and conversions", now: 54 },
  { name: "Scatterplots", now: 63 },
  { name: "Probability", now: 71 },
];

export const TOPICS = [
  ["Marine ecologist Ilse Marrow and colleagues tracked how quickly seagrass returned to four bays", 33],
  ["Economist Tomas Bell compared bus fares in five towns before and after a price freeze", 58],
  ["In a study of night shifts, nurses at two clinics recorded how long they slept", 46],
  ["Botanist Rhea Quill grew the same fern under three colors of light for eight weeks", 71],
  ["Historian Ada Finch counted the letters posted from one harbor town between 1880 and 1900", 40],
  ["Researchers measured how far paper gliders flew when their wings were folded at four angles", 64],
  ["The city of Larkhaven recorded how many people crossed its footbridge each month", 82],
  ["Geologist Per Holm dated layers of ash from three volcanoes on the same island", 52],
  ["A museum asked visitors of different ages how long they stayed in each gallery", 77],
  ["Engineers tested how much weight four kinds of rope could hold when wet", 86],
].map(([text, p]) => ({ text: text as string, p: p as number }));
