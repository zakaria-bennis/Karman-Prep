import { expect, it } from "vitest";
import { nameHas } from "./find-name";

it.each([
  ["Zoë Adeyemi", "zoe"],
  ["Zoe Adeyemi", "zoë"],
  ["Anne-Marie Jónsdóttir", "jonsdottir"],
  ["Anne-Marie Jónsdóttir", "anne marie"],
  ["Liam O’Brien", "o'brien"],
  ["Liam O'Brien", "O’Brien"],
  ["Liam O’Brien", "obrien"],
  ["Theo St. Clair", "st clair"],
  ["Theo St. Clair", "stclair"],
  ["Jun-seo Park", "junseo"],
  ["Jun-seo Park", "jun seo p"],
  ["Lucía Fernández de Córdoba", "fernandez cordoba"],
  ["Đặng Łukasz Sørensen", "dang lukasz sorensen"],
  ["Nguyễn 佐藤", "佐藤"],
  ["D’Angelo الأنصاري", "الأنصاري"],
  ["Ava Moore", "  ava  moore "],
  ["Ava Moore", ""],
])("%s is found by %s", (name, typed) => expect(nameHas(name, typed)).toBe(true));

it("does not find another name", () => {
  expect(nameHas("Zoë Adeyemi", "zoey")).toBe(false);
  expect(nameHas("Ava Moore", "佐藤")).toBe(false);
  expect(nameHas("Ava Moore", "ava oore")).toBe(false);
  expect(nameHas("Jun-seo Park", "junho")).toBe(false);
});
