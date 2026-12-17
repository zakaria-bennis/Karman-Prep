/*
 * Glass tints: the themes a student owns and picks in Rewards (founder, 2026-11-17: "themes become
 * tints of the frosted glass", adaptive to day and night: red is rosy in light and crimson in dark,
 * blue is baby blue in light and navy in dark). A tint colors the quiz's glass and nothing else.
 *
 * Everything about a tint is here: its name, its two colors, its price, how owning one is kept and
 * which one is on. Pure, so the page, the server action and the tests agree.
 *
 * Owning: a bought tint is held like a pass, one at most, in portal_rewards.passes under
 * "glass:<id>", and paid for through portal_spend like every other spend. The pick is one of the
 * student's choices (student_settings.prefs.glass), so it follows the account to any device. A pick
 * the student does not own reads as the free one.
 *
 * The price is a stand-in of mine (2026-12-01), set between his second chance (500) and his streak
 * saver (1,500). He has not seen it.
 */

export const TINT_IDS = ["frost", "blue", "rose", "green", "purple", "teal"] as const;
export type TintId = (typeof TINT_IDS)[number];

/** The glass every student starts with, free: the quiz's own frost, untouched. */
export const DEFAULT_TINT: TintId = "frost";

/** What every other tint costs, in coins. */
export const TINT_PRICE = 750;

type Rgb = readonly [number, number, number];

export type Tint = {
  id: TintId;
  name: string;
  /** The color the glass leans to by day (a pastel, under dark text) and by night (deep, under
   *  light text). The free one has none. */
  day?: Rgb;
  night?: Rgb;
};

export const TINTS: readonly Tint[] = [
  { id: "frost", name: "Frost" },
  { id: "blue", name: "Blue", day: [176, 214, 255], night: [14, 34, 92] },
  { id: "rose", name: "Rose", day: [255, 190, 204], night: [92, 16, 36] },
  { id: "green", name: "Green", day: [182, 234, 198], night: [10, 62, 40] },
  { id: "purple", name: "Purple", day: [216, 196, 255], night: [44, 20, 92] },
  { id: "teal", name: "Teal", day: [170, 232, 228], night: [6, 58, 66] },
];

export const isTintId = (value: unknown): value is TintId =>
  typeof value === "string" && (TINT_IDS as readonly string[]).includes(value);

export const tintOf = (id: TintId): Tint => TINTS.find((t) => t.id === id) ?? TINTS[0];

/** Where a bought tint is held among the student's passes. */
export const tintPassKey = (id: TintId) => `glass:${id}`;

export function ownsTint(id: TintId, passes: Readonly<Record<string, number>> | null | undefined) {
  return id === DEFAULT_TINT || (passes?.[tintPassKey(id)] ?? 0) > 0;
}

/** The tint that is on: the student's pick when it is theirs, the free one otherwise. */
export function activeTint(
  pick: unknown,
  passes: Readonly<Record<string, number>> | null | undefined
): TintId {
  return isTintId(pick) && ownsTint(pick, passes) ? pick : DEFAULT_TINT;
}

/** The quiz's pieces of glass as they are with no tint (quiz-shell.module.css; a test keeps the two
 *  equal): the question's page, the top bar, and a menu that floats over the page; then the thinner
 *  page and bar of a quiz with a picture of its own behind it (the challenge question). */
export const GLASS_BASE = {
  day: {
    panel: [255, 251, 244, 0.62],
    bar: [255, 251, 244, 0.8],
    sheet: [255, 253, 249, 0.84],
    thin: [255, 251, 244, 0.78],
    thinbar: [255, 251, 244, 0.86],
  },
  night: {
    panel: [14, 16, 34, 0.72],
    bar: [14, 16, 34, 0.84],
    sheet: [56, 54, 64, 0.78],
    thin: [14, 16, 34, 0.5],
    thinbar: [14, 16, 34, 0.66],
  },
} as const;

export type GlassPart = keyof (typeof GLASS_BASE)["day"];
export type GlassMode = keyof typeof GLASS_BASE;

/** How far each piece leans to the tint. A menu leans less, so it still stands off the page. */
const LEAN: Record<GlassPart, number> = {
  panel: 0.8,
  bar: 0.8,
  sheet: 0.5,
  thin: 0.8,
  thinbar: 0.8,
};

const css = ([r, g, b, a]: readonly number[]) => `rgb(${r} ${g} ${b} / ${a})`;

/** One piece of the quiz's glass in a tint: the plain glass leaned to the tint's color, as
 *  see-through as it was. */
export function tintGlass(id: TintId, mode: GlassMode, part: GlassPart): string {
  const base = GLASS_BASE[mode][part];
  const to = tintOf(id)[mode];
  if (!to) return css(base);
  const k = LEAN[part];
  const lean = (from: number, toward: number) => Math.round(from + (toward - from) * k);
  return css([lean(base[0], to[0]), lean(base[1], to[1]), lean(base[2], to[2]), base[3]]);
}

const PARTS: readonly GlassPart[] = ["panel", "bar", "sheet", "thin", "thinbar"];
const MODES: readonly GlassMode[] = ["day", "night"];

/** The custom properties the quiz reads (quiz-shell.module.css), by name. */
export const TINT_VARS: readonly string[] = MODES.flatMap((mode) =>
  PARTS.map((part) => `--kp-glass-${part}-${mode}`)
);

/** What to set on the page for a tint: nothing for the free one, so the quiz keeps its own glass. */
export function tintVars(id: TintId): Record<string, string> {
  if (id === DEFAULT_TINT) return {};
  return Object.fromEntries(
    MODES.flatMap((mode) =>
      PARTS.map((part) => [`--kp-glass-${part}-${mode}`, tintGlass(id, mode, part)])
    )
  );
}
