// Finding a student by what a tutor types: accents, apostrophes, hyphens, periods and spaces don't matter, so "zoe"
// finds Zoë, "junseo" finds Jun-seo and "st clair" finds St. Clair, and a word between may be left out ("de"). The one rule of every student search in the tutor portal. Pure.

/** Letters that stay whole when their accents are taken off. */
const WHOLE: Record<string, string> = {
  ø: "o",
  ł: "l",
  đ: "d",
  ð: "d",
  ı: "i",
  þ: "th",
  æ: "ae",
  œ: "oe",
  ß: "ss",
};

/** A name, or what was typed for one, as they are compared. */
export const plainName = (words: string): string =>
  words
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[øłđðıþæœß]/g, (c) => WHOLE[c])
    .replace(/['’‘ʼʻ`´]/g, "")
    .replace(/[\s\p{Pd}.,]+/gu, " ")
    .trim();

export const nameHas = (name: string, typed: string): boolean => {
  const [whole, asked] = [plainName(name), plainName(typed)];
  const words = whole.split(" ");
  const joined = asked.replaceAll(" ", "");
  return (
    whole.includes(asked) ||
    words.some((_, i) => words.slice(i).join("").startsWith(joined)) ||
    asked.split(" ").every((part) => words.some((word) => word.startsWith(part)))
  );
};
