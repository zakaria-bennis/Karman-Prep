import { describe, expect, it } from "vitest";
import { filmKey, filmPass, readPass, serveFilm, type FilmStore } from "./film-door";
import { FILMED, filmFor } from "./films";
import { SKILLS72 } from "@/lib/skills/ids72";

const SECRET = "a secret for the tests";
const FILM = { film: "k3v9x2ab", stamp: "0a1b2c3d" };
const NOW = Date.UTC(2027, 0, 5);

describe("the list of lesson films", () => {
  it("gives each a number of its own, a stamp and a lesson's length", () => {
    expect(FILMED.length).toBeGreaterThan(0);
    for (const id of FILMED) {
      const { film, stamp, seconds } = filmFor(id)!;
      expect(film).toMatch(/^[a-z0-9]{8}$/);
      expect(stamp).toMatch(/^[0-9a-f]{8}$/);
      expect(seconds).toBeGreaterThanOrEqual(4 * 60);
      expect(seconds).toBeLessThanOrEqual(7 * 60 + 40);
    }
    expect(new Set(FILMED.map((id) => filmFor(id)!.film)).size).toBe(FILMED.length);
  });

  it("names only skills of the one list", () => {
    const ids = SKILLS72.map((s) => s.id);
    expect(FILMED.filter((id) => !ids.includes(id))).toEqual([]);
  });

  it("gives null for a skill with none", () => {
    expect(filmFor("m-no-such-skill")).toBeNull();
    expect(filmFor("constructor")).toBeNull();
  });
});

describe("a pass", () => {
  const pass = filmPass(SECRET, FILM, "mp4", NOW);

  it("opens its own file for two hours, and never says where the file is", () => {
    const key = filmKey(SECRET, FILM.film, FILM.stamp, "mp4");
    expect(readPass(SECRET, pass, NOW + 1.9 * 3600_000)).toEqual({ key, part: "mp4" });
    expect(readPass(SECRET, pass, NOW + 2.1 * 3600_000)).toBeNull();
    expect(key).toMatch(/^lessons\/[0-9a-f]{64}\.mp4$/);
    expect(pass).not.toContain(key.slice(8, 72));
  });

  it("opens nothing once changed, or with another secret", () => {
    const still = filmPass(SECRET, FILM, "jpg", NOW);
    expect(readPass(SECRET, still.replace(".jpg.", ".mp4."), NOW)).toBeNull();
    expect(readPass(SECRET, pass.replace(FILM.film, "zzzzzzzz"), NOW)).toBeNull();
    expect(readPass("another", pass, NOW)).toBeNull();
    expect(readPass(SECRET, "../../secrets", NOW)).toBeNull();
  });
});

describe("reading a film out", () => {
  const bytes = Uint8Array.from({ length: 100 }, (_, i) => i);
  let looks = 0;
  // as R2 answers: the whole size, the part asked for, and a throw for a part that is not there
  const store: FilmStore = {
    head: async () => ({ size: 100 }),
    get: async (key, options) => {
      looks++;
      if (key !== "k") return null;
      const r = options?.range;
      const from = !r ? 0 : "suffix" in r ? 100 - Math.min(100, r.suffix) : r.offset;
      if (from >= 100) throw new Error("get: The requested range is not satisfiable (10039)");
      const to = r && "length" in r && r.length ? from + r.length : 100;
      return { size: 100, body: new Response(bytes.slice(from, to)).body! };
    },
  };
  const ask = (range: string | null, key = "k") => serveFilm(store, { key, part: "mp4" }, range);

  it("gives the part a player asks for", async () => {
    const res = await ask("bytes=10-19");
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 10-19/100");
    expect(res.headers.get("content-length")).toBe("10");
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([...bytes.slice(10, 20)]);
    expect(looks).toBe(1);
    for (const [asked, given, count] of [
      ["bytes=0-1", "bytes 0-1/100", 2],
      ["bytes=90-", "bytes 90-99/100", 10],
      ["bytes=-5", "bytes 95-99/100", 5],
      ["bytes=0-9999", "bytes 0-99/100", 100],
    ] as const) {
      const part = await ask(asked);
      expect([part.status, part.headers.get("content-range")]).toEqual([206, given]);
      expect(part.headers.get("content-length")).toBe(String(count));
      expect((await part.arrayBuffer()).byteLength).toBe(count);
    }
  });

  it("gives all of it when no part is asked for, and refuses a part it has not", async () => {
    const whole = await ask(null);
    expect(whole.status).toBe(200);
    expect((await whole.arrayBuffer()).byteLength).toBe(100);
    const beyond = await ask("bytes=100-");
    expect([beyond.status, beyond.headers.get("content-range")]).toEqual([416, "bytes */100"]);
    expect((await ask(null, "missing")).status).toBe(404);
  });
});
