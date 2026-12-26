// The endless run or time trial a page's button starts: on one skill, one domain or a whole section. With no
// student signed in (the design pages) it is a made-up play under the same placard.
import { SKILLS72 } from "@/lib/skills/ids72";
import type { PlayScope } from "@/lib/play/types";
import { CIRCLES, DAILY } from "./demo-questions";
import type { PlayRequest } from "./usePlay";

export type On = { kind: "skill" | "domain" | "section"; name: string };

export function scopeOf({ kind, name }: On): PlayScope | null {
  if (kind === "section")
    return name === "Math" || name === "Reading and Writing"
      ? { kind: "section", section: name }
      : null;
  if (kind === "domain") return { kind: "domain", domain: name };
  const skill = SKILLS72.find((s) => s.name === name);
  return skill ? { kind: "skill", skillId: skill.id } : null;
}

export function requestOf(kind: "endless" | "trial", on: On, real: boolean): PlayRequest {
  const scope = real ? scopeOf(on) : null;
  return scope ? { kind, scope } : demoOf(kind, on.name);
}

/** A made-up play under its placard. */
export const demoOf = (kind: "endless" | "trial" | "daily", name = ""): PlayRequest => ({
  kind: "demo",
  title: kind === "daily" ? "Daily 10" : name,
  questions: kind === "daily" ? DAILY : CIRCLES,
  placard: { kind, name },
});
