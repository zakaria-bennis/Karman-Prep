import { expect, it } from "vitest";
import { PREF_KEYS, readPrefs } from "./prefs";
import { prefsPatchSchema } from "./prefs-patch";

const good = {
  textStep: 2,
  clear: 40,
  still: true,
  angle: "deg",
  showClock: false,
  remindEmail: true,
  notifyChat: true,
  remindDaily: false,
  dailyAt: 960,
  extraTime: 1.5,
  theme: "light",
  glass: "blue",
};
const bad: Record<string, unknown[]> = {
  textStep: [-1, 4, 1.5, "1", null, NaN],
  clear: [-1, 101, Infinity, "40"],
  still: [1, "true", null],
  angle: ["grad", 1],
  showClock: [0],
  remindEmail: ["yes"],
  notifyChat: [null],
  remindDaily: [{}],
  dailyAt: [1440, -5, 10.5],
  extraTime: [3, "2", 1.25],
  theme: ["night", true],
  glass: ["orange", 2],
};

it("saves and reads every choice there is", () => {
  expect(Object.keys(good)).toEqual(PREF_KEYS);
  expect(prefsPatchSchema.parse(good)).toEqual(good);
  expect(readPrefs(good)).toEqual(good);
});

it("refuses the wrong kind and what is out of range, when saving and when reading", () => {
  expect(Object.keys(bad)).toEqual(PREF_KEYS);
  for (const [key, values] of Object.entries(bad))
    for (const value of values) {
      expect(prefsPatchSchema.safeParse({ [key]: value }).success, `${key} ${value}`).toBe(false);
      expect(readPrefs({ ...good, [key]: value })).not.toHaveProperty(key);
    }
});

it("refuses an unknown choice and an empty change", () => {
  expect(prefsPatchSchema.safeParse({ theme: "dark", admin: true }).success).toBe(false);
  expect(prefsPatchSchema.safeParse({}).success).toBe(false);
});
