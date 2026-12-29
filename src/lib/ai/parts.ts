/*
 * The parts of Karman's AI that the founder switches at /admin/ai, and what each needs on the server before
 * it can be on. The switches themselves are in ./switches.ts. Pure.
 */
import { remixReady } from "@/lib/remix/settings";
import { aiReady } from "./host";

export const AI_PARTS = ["tutor", "voice", "work", "remix", "session"] as const;
export type AiPart = (typeof AI_PARTS)[number];
/** "staff": admin accounts only, to try a part before students have it. */
export type Who = "off" | "staff" | "everyone";
export const WHO_WORDS: Record<Who, string> = {
  off: "Off",
  staff: "Only me",
  everyone: "Everyone",
};
export type Switches = Record<AiPart, Who>;

/** The key of its row in admin_switches. */
export const keyOf = (part: AiPart) => `ai_${part}`;
export const ALL_OFF: Switches = {
  tutor: "off",
  voice: "off",
  work: "off",
  remix: "off",
  session: "off",
};

/** A transcript has other people in it, so there is no trying it on staff alone. */
export const canTry = (part: AiPart): boolean => part !== "session";

type Env = Record<string, string | undefined>;
/** The server has the key it needs. Calculator work is checked with no AI, but the same panel asks for
 *  writing and photos, which nobody could read without one. */
export const hasKey = (env: Env, part: AiPart): boolean =>
  part === "remix" ? remixReady(env) : aiReady(env, part === "voice" ? "tutor" : part);

/** What one account has. Talking is a way to reach the tutor, so it goes with it. */
export function partsOf(switches: Switches, staff: boolean, env: Env): Set<AiPart> {
  const has = new Set(
    AI_PARTS.filter(
      (p) => (switches[p] === "everyone" || (staff && switches[p] === "staff")) && hasKey(env, p)
    )
  );
  if (!has.has("tutor")) has.delete("voice");
  return has;
}
