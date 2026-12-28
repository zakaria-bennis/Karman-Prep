import { afterEach, describe, expect, it, vi } from "vitest";
import { fileFor, filesOf, findSchools, match, type SchoolName } from "./school-names";

const S = (name: string, place: string): SchoolName => ({ name, place });
const LIST = [
  S("Abraham Lincoln High School", "San Jose, CA"),
  S("Lincoln High School", "Dallas, TX"),
  S("Lincoln Academy", "Newcastle, ME"),
  S("St. Mary's High School", "Lincoln, NE"),
];

afterEach(() => vi.unstubAllGlobals());

describe("school names", () => {
  it("files a school under each telling word of its name and town", () => {
    expect(filesOf(LIST[1])).toEqual(["li", "da"]);
    expect(filesOf(LIST[3])).toEqual(["st", "ma", "li"]);
  });

  it("reads the file of the longest telling word, and none before there is one", () => {
    expect(fileFor("lincoln high")).toBe("li");
    expect(fileFor("St Mary's")).toBe("ma");
    expect(fileFor("The High School")).toBeNull();
    expect(fileFor("L")).toBeNull();
  });

  it("finds the names that begin with what was typed first, and reads a town, HS and St.", () => {
    expect(match("lincoln", LIST).map((s) => s.name)).toEqual([
      "Lincoln Academy",
      "Lincoln High School",
      "Abraham Lincoln High School",
      "St. Mary's High School",
    ]);
    expect(match("lincoln hs dallas", LIST)).toEqual([LIST[1]]);
    expect(match("st marys", LIST)).toEqual([LIST[3]]);
    expect(match("hogwarts", LIST)).toEqual([]);
  });

  it("asks for one small file once, and finds nothing without the network", async () => {
    const get = vi.fn(
      async () => new Response(JSON.stringify([["Quartz Hill High", "Quartz Hill, CA"]]))
    );
    vi.stubGlobal("fetch", get);
    expect(await findSchools("quartz")).toEqual([S("Quartz Hill High", "Quartz Hill, CA")]);
    await findSchools("quartz hill");
    expect(get.mock.calls).toEqual([["/school-names/qu.json"]]);
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    expect(await findSchools("xavier")).toEqual([]);
  });
});
