// Every place in the Library has one address, and the address leads back to it.
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { LIBRARY, addressOf, placeIn, type LibraryPlace } from "./libraryPlace";
import { buildSkills } from "./skills72";

const skills = buildSkills();
const read = (address: string) => placeIn(new URLSearchParams(address), skills);
const circles = { ...skills.Math.flatMap((d) => d.skills).find((s) => /^Circles/.test(s.name))! };

const PLACES: LibraryPlace[] = [
  LIBRARY,
  { ...LIBRARY, section: "Math" },
  { ...LIBRARY, section: "Reading and Writing", folders: true },
  { ...LIBRARY, section: "Math", domain: "Problem-Solving and Data Analysis" },
  { ...LIBRARY, section: "Math", domain: "Not started" },
  {
    ...LIBRARY,
    section: "Math",
    folders: true,
    skill: { ...circles, domain: "Geometry and Trigonometry" },
  },
  { ...LIBRARY, section: "Math", domain: "Gold", skill: { ...circles, domain: "Gold" } },
];

it("writes each place as its own address and reads it back", () => {
  const all = PLACES.map(addressOf);
  expect(new Set(all).size).toBe(PLACES.length);
  PLACES.forEach((place, i) => {
    const back = read(all[i]);
    expect(addressOf(back), all[i]).toBe(all[i]);
    expect(back).toMatchObject({ ...place, skill: place.skill && { name: place.skill.name } });
  });
});

it("a skill's address alone leads back to its domain", () => {
  expect(read("skill=rw-main-idea")).toMatchObject({
    section: "Reading and Writing",
    folders: false,
    domain: "Information and Ideas",
    skill: { name: "Central ideas" },
  });
});

it("an address nobody wrote opens the nearest place there is", () => {
  expect(read("subject=history&view=skills&domain=algebra")).toEqual(LIBRARY);
  expect(read("subject=math&domain=craft-and-structure")).toEqual({ ...LIBRARY, section: "Math" });
  expect(read("subject=math&view=skills&skill=nothing")).toEqual({
    ...LIBRARY,
    section: "Math",
    folders: true,
  });
});
