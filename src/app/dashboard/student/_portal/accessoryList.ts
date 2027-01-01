// Every accessory in its order: its place in this list is its id (accessories.tsx),.
import { HEAD } from "./accessoryHead";
import type { Kind } from "./accessoryKit";
import { EYES, NECK, SIDE } from "./accessoryRest";

export const KINDS: Kind[] = [...HEAD, ...EYES, ...NECK, ...SIDE];
const byId = new Map(KINDS.map((kind, i) => [String(i), kind]));
export const kindOf = (id: string): Kind | undefined => byId.get(id);
