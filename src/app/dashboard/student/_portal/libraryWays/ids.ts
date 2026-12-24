import { SKILLS72 } from "@/lib/skills/ids72";
export const skill72ByName = (name: string) => SKILLS72.find((s) => s.name === name)?.id ?? "";
