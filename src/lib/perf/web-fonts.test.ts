// The faces (app/web-fonts.css) are declared once, in the root layout's styles. A face declared with next/font in any other
// file pulls a bundle of the portals' and the quiz's styles into each website page again, 24 to 46 KB. And each face asked
// for ahead is 23 to 42 KB before a screen's first word.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { FACE } from "@/components/shared/web-fonts";

const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesIn(path);
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
const files = filesIn("src");
const css = readFileSync("src/app/web-fonts.css", "utf8");
const code = readFileSync("src/components/shared/EarlyFaces.tsx", "utf8");

it("next/font stays in the root layout, and preloads nothing there", () => {
  const fonts = files.filter((f) => /from "next\/font/.test(readFileSync(f, "utf8")));
  expect(fonts).toEqual(["src/app/layout.tsx"]);
  const layout = readFileSync(fonts[0], "utf8");
  expect(layout.match(/preload: false/g)).toHaveLength(layout.match(/localFont\(\{/g)!.length);
  expect(layout).toContain('import "./web-fonts.css"');
});

it("only these ask for a face ahead, each for the faces of its first screen", () => {
  const asked = files.flatMap((f) =>
    [...readFileSync(f, "utf8").matchAll(/<EarlyFaces faces=\{(.*)\} \/>/g)].map((m) => [f, m[1]])
  );
  expect(Object.fromEntries(asked)).toEqual({
    "src/app/(site)/billing/page.tsx": '["fraunces"]',
    "src/app/(site)/pricing/page.tsx": '["fraunces"]',
    "src/app/(site)/program/page.tsx": '["fraunces"]',
    "src/app/dashboard/student/loading.tsx": '["hanken", "heading"]',
    "src/app/school/report/[classId]/page.tsx": '["hanken", "heading"]',
    "src/app/studio/layout.tsx": '["hanken", "youngSerif"]',
    "src/components/portal/PortalPlace.tsx": '["hanken", "heading"]',
    "src/components/site/SitePage.tsx": 'lit ? ["hanken", "youngSerif"] : ["hanken"]',
  });
  // from a server component the wish goes out only after the whole page
  expect(code.startsWith('"use client";')).toBe(true);
});

it("every face has its class, its fallback and its file, and is asked for at the address the styles name", () => {
  for (const [face, name] of Object.entries(FACE)) {
    expect(css).toContain(`.${name} {`);
    expect(css).toContain(`: ${face}, "${face} Fallback";`);
    expect(css).toContain(`font-family: "${face} Fallback";`);
  }
  const inCss = [...css.matchAll(/url\("\.\/(.+?)"\)/g)].map((m) => m[1]);
  expect(inCss).toHaveLength(Object.keys(FACE).length);
  for (const file of inCss) expect(statSync(join("src/app", file)).size).toBeGreaterThan(1000);
  for (const [, file] of code.matchAll(/new URL\("\.\.\/\.\.\/app\/(.+?)"/g))
    expect(inCss).toContain(file);
});
