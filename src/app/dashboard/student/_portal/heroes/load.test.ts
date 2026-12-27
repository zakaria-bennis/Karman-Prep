import { readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { FILES } from "./load";
import { drawPage, LEAVES, PAGE } from "./pageArt";

it("fetches ahead every picture and shape of the Library's scene, and nothing that is not there", () => {
  expect([...FILES].sort()).toEqual(
    readdirSync("public/library", { withFileTypes: true })
      // its stills (still/) are only for where it cannot be drawn: fetched there, and nowhere ahead
      .filter((file) => file.isFile())
      .map(({ name }) => `/library/${name}`)
      .sort()
  );
});

it("prints every page with a pen alone, so it can be done off the page", () => {
  expect(typeof document).toBe("undefined");
  const wrote: string[] = [];
  const pen = new Proxy(
    {},
    {
      get: (_, name) => {
        if (name === "measureText") return (t: string) => ({ width: t.length * 7 });
        if (name === "fillText") return (t: string) => void wrote.push(t);
        return () => ({ addColorStop() {} });
      },
      set: () => true,
    }
  ) as CanvasRenderingContext2D;
  for (let n = 0; n < 2 + 2 * LEAVES; n++) drawPage(pen, n);
  expect(wrote).toContain("Book I");
  expect(wrote).toContain(String(2 + 2 * LEAVES));
  expect(PAGE).toEqual({ wide: 704, tall: 968 });
});
