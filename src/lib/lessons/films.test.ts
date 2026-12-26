import { describe, expect, it } from "vitest";
import { FILMED, filmFor } from "./films";

describe("the lesson films", () => {
  it("each have an address that changes with the film, and a lesson's length", () => {
    expect(FILMED.length).toBeGreaterThan(0);
    for (const id of FILMED) {
      const film = filmFor(id)!;
      const file = `https://images.karmanprep.com/lessons/${id}-[0-9a-f]{8}`;
      expect(id).toMatch(/^(rw|m)-[a-z0-9-]+$/);
      expect(film.video).toMatch(new RegExp(`^${file}\\.mp4$`));
      expect(film.captions).toMatch(new RegExp(`^${file}\\.vtt$`));
      expect(film.still).toMatch(new RegExp(`^${file}\\.jpg$`));
      expect(film.seconds).toBeGreaterThanOrEqual(4 * 60);
      expect(film.seconds).toBeLessThanOrEqual(7 * 60 + 40);
    }
  });

  it("give null for a skill with none", () => {
    expect(filmFor("m-no-such-skill")).toBeNull();
    expect(filmFor("constructor")).toBeNull();
  });
});
