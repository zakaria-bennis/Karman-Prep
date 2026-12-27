// A custom property registered with @property is registered for the whole document, from whichever
// stylesheet it comes, CSS modules too. Anywhere else that sets the same name to another kind of value (a
// color where a number was registered) is then quietly thrown away and the initial value used instead, so a
// night sky paints as nothing. This holds every registered name to one kind of value in the whole site.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");
const files = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.(css|tsx?)$/.test(f) && !/\.test\.tsx?$/.test(f))
  .map((f) => ({
    name: relative(process.cwd(), join(SRC, f)),
    css: f.endsWith(".css"),
    text: readFileSync(join(SRC, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
  }));

type Kind = "color" | "number" | "integer" | "length" | "angle";

/** Whether a value can stand for the registered kind; null when only the browser could tell. */
export function fits(kind: Kind, raw: string): boolean | null {
  const value = raw.trim().replace(/\s*!important$/, "");
  if (/^(inherit|initial|unset|revert|revert-layer)$/.test(value)) return true;
  if (/^var\(/.test(value) || value.includes("${")) return null;
  const math = /^(calc|clamp|min|max|abs|round|mod|sin|cos|tan)\(/.test(value);
  const color =
    /^(#[\da-f]{3,8}$|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\()/i.test(
      value
    ) || /^(transparent|currentcolor|black|white)$/i.test(value);
  if (kind === "color") return color;
  if (math) return null;
  if (kind === "number") return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(value);
  if (kind === "integer") return /^[-+]?\d+$/.test(value);
  if (kind === "length")
    return /^[-+]?(0|(\d+\.?\d*|\.\d+)(px|r?em|[sld]?v[hw]|ch|cq\w+))$/.test(value);
  return /^[-+]?(\d+\.?\d*|\.\d+)(deg|turn|rad|grad)$/.test(value);
}

const registered = files.flatMap((f) =>
  [...f.text.matchAll(/@property\s+(--[\w-]+)\s*\{[^}]*?syntax:\s*["']<([a-z]+)>["']/g)].map(
    (m) => ({
      name: m[1],
      kind: m[2] as Kind,
      file: f.name,
    })
  )
);

/** Every value a name is given: in CSS, and as a plain string or number in a component's style. */
function values(name: string) {
  const inCss = new RegExp(`(?<![\\w-])${name}\\s*:\\s*([^;{}]+)`, "g");
  const inCode = new RegExp(
    `["'\`\\[]${name}["'\`]\\]?\\s*(?::|,)\\s*(?:"([^"]*)"|'([^']*)'|\`([^\`]*)\`|(-?[\\d.]+)\\s*[,}\\n)])`,
    "g"
  );
  return files.flatMap((f) =>
    [...f.text.matchAll(inCss), ...(f.css ? [] : f.text.matchAll(inCode))].map((m) => ({
      file: f.name,
      value: m[1] ?? m[2] ?? m[3] ?? m[4] ?? "",
    }))
  );
}

describe("custom properties registered for the whole document", () => {
  it("finds them", () => expect(registered.length).toBeGreaterThan(8));

  it("are registered as one kind only", () => {
    const kinds = new Map<string, Set<string>>();
    for (const r of registered) kinds.set(r.name, (kinds.get(r.name) ?? new Set()).add(r.kind));
    expect([...kinds].filter(([, k]) => k.size > 1).map(([n]) => n)).toEqual([]);
  });

  it("are never set to another kind of value anywhere", () => {
    const wrong = registered.flatMap((r) =>
      values(r.name)
        .filter((v) => fits(r.kind, v.value) === false)
        .map((v) => `${v.file}: ${r.name} is a ${r.kind} (${r.file}), set to ${v.value.trim()}`)
    );
    expect(wrong).toEqual([]);
  });

  it("tells a color from a number", () => {
    expect(fits("number", "#0b1026")).toBe(false);
    expect(fits("number", "linear-gradient(#000, #fff)")).toBe(false);
    expect(fits("number", "0.4")).toBe(true);
    expect(fits("color", "0.4")).toBe(false);
    expect(fits("color", "calc(1 + 2)")).toBe(false);
    expect(fits("color", "rgb(1 2 3 / 0.4)")).toBe(true);
    expect(fits("color", "var(--x)")).toBeNull();
  });
});
