import type { Question } from "../_portal/sure";

/** Asked before a student is put in a class, wherever that is done: who, where, and who hears of it. */
export const placing = (name: string, to: string, from?: string | null): Question =>
  from
    ? {
        title: `Move ${name} to ${to}?`,
        say: `They leave ${from}, and are emailed about the new class.`,
        yes: "Move them",
      }
    : {
        title: `Place ${name} in ${to}?`,
        say: "They are emailed about the class.",
        yes: "Place them",
      };

/** Asked before a student is taken out of one. */
export const takingOut = (name: string, from: string): Question => ({
  title: `Take ${name} out of ${from}?`,
  say: "They lose their seat in it now. You can place them again.",
  yes: "Take them out",
  ends: true,
});
