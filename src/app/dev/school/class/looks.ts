export const LOOKS = ["line", "list", "groups"] as const;
export type Look = (typeof LOOKS)[number];
