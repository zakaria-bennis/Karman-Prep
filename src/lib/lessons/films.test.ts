import { describe, expect, it } from "vitest";
import { askedRange, filmKey, filmPass, readPass, serveFilm, type FilmStore } from "./film-door";
import { FILMED, filmFor } from "./films";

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

  it("gives null for a skill with none", () => {
    expect(filmFor("m-no-such-skill")).toBeNull();
    expect(filmFor("constructor")).toBeNull();
  });
});

describe("a pass", () => {
  const pass = filmPass(SECRET, FILM, "mp4", NOW);

  it("opens its own file for some hours, and never says where the file is", () => {
    const key = filmKey(SECRET, FILM.film, FILM.stamp, "mp4");
    expect(readPass(SECRET, pass, NOW + 11 * 3600_000)).toEqual({ key, part: "mp4" });
    expect(readPass(SECRET, pass, NOW + 13 * 3600_000)).toBeNull();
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
  const store: FilmStore = {
    head: async (key) => (key === "k" ? { size: 100 } : null),
    get: async (_key, options) => {
      const r = options?.range as { offset: number; length: number } | undefined;
      const part = r ? bytes.slice(r.offset, r.offset + r.length) : bytes;
      return { body: new Response(part).body! };
    },
  };
  const ask = (range: string | null, key = "k") => serveFilm(store, { key, part: "mp4" }, range);

  it("gives the part a player asks for", async () => {
    const res = await ask("bytes=10-19");
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 10-19/100");
    expect(res.headers.get("content-length")).toBe("10");
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([...bytes.slice(10, 20)]);
    expect(askedRange("bytes=90-", 100)).toEqual({ from: 90, to: 99 });
    expect(askedRange("bytes=-5", 100)).toEqual({ from: 95, to: 99 });
    expect(askedRange("bytes=0-9999", 100)).toEqual({ from: 0, to: 99 });
  });

  it("gives all of it when no part is asked for, and refuses a part it has not", async () => {
    const whole = await ask(null);
    expect(whole.status).toBe(200);
    expect((await whole.arrayBuffer()).byteLength).toBe(100);
    expect((await ask("bytes=100-")).status).toBe(416);
    expect((await ask(null, "missing")).status).toBe(404);
  });
});
