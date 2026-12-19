// The background options /dev/glass-tints can show behind the quiz (BackgroundOption.tsx draws them).
// A plain module, so the page (a server component) can read the list as well as the client part.
export const BG_OPTIONS = ["now", "settled", "film", "wash"] as const;
export type BgOption = (typeof BG_OPTIONS)[number];
