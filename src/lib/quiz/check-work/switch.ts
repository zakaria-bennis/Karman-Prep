/** "Check my work" is off until the founder turns it on (CHECK_WORK=on). Alone in its file, so a page can ask
 *  without loading the checker. */
export const checkWorkOn = (env: Record<string, string | undefined>): boolean =>
  env.CHECK_WORK === "on";
