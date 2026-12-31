import { SKILLS72 } from "./ids72";

/** Whether a piece of homework's title names this skill, and not a longer one its name is part of. */
export const isOnSkill = (title: string, name: string) =>
  title.includes(name) &&
  !SKILLS72.some((s) => s.name !== name && s.name.includes(name) && title.includes(s.name));
