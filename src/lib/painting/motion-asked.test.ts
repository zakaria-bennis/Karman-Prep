// One switch for everything: a screen that asks the device alone whether to move does not hear "Reduce motion" when it
// is pressed on the page. Ask `prefersStill`, `useStill`, `onStill` or `glide` (motion.ts).
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const ALLOWED = [
  "src/lib/painting/motion.ts",
  // listens for a change of the device's setting, and asks prefersStill
  "src/lib/places/stage.ts",
  // the landscape and the room over it ask for both
  "src/components/site/SiteValley.tsx",
  "src/components/site/company/ContactRoom.tsx",
  // told of the switch by the quiz (CalculatorScope)
  "src/components/calculator/KarmanCalculator.ts",
  "src/components/calculator/ui/controller/media.ts",
];

const code = readdirSync("src", { recursive: true, encoding: "utf8" })
  .map((f) => `src/${f}`)
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !ALLOWED.includes(f));

it("no screen asks the device alone whether to move, and none glides without asking", () => {
  const wrong = code.filter((f) => {
    const text = readFileSync(f, "utf8").replace(/@media\s*\(prefers-reduced-motion/g, "");
    return (
      /\(prefers-reduced-motion/.test(text) ||
      (/behavior: ?["']smooth["']/.test(text) && !f.startsWith("src/app/studio/"))
    );
  });
  expect(wrong).toEqual([]);
});
