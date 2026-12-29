// The fifteen characters beside Karman, who has his own folder (components/portal/karman), and what is made as a solid for
// them to wear.
import type { FaceKind } from "@/app/dashboard/student/_portal/characters";
import type { Animal, Make } from "./kinds";
import { BADGER } from "./badger";
import { BEAR } from "./bear";
import { HATS } from "./brims";
import { DEER } from "./deer";
import { FROG } from "./frog";
import { HEDGEHOG } from "./hedgehog";
import { KOALA } from "./koala";
import { LYNX } from "./lynx";
import { OTTER } from "./otter";
import { OWL } from "./owl";
import { RABBIT } from "./rabbit";
import { SQUIRREL } from "./squirrel";
import { REDPANDA } from "./redpanda";
import { STAG } from "./stag";
import { TIGER } from "./tiger";
import { WOLF } from "./wolf";
import { glasses, hat, scarf } from "./wear";

export const ANIMALS: Record<Exclude<FaceKind, "fox">, Animal> = {
  owl: OWL,
  frog: FROG,
  rabbit: RABBIT,
  deer: DEER,
  badger: BADGER,
  lynx: LYNX,
  wolf: WOLF,
  koala: KOALA,
  stag: STAG,
  tiger: TIGER,
  hedgehog: HEDGEHOG,
  bear: BEAR,
  otter: OTTER,
  squirrel: SQUIRREL,
  redpanda: REDPANDA,
};

/** By its name in the wardrobe (accessories.tsx). */
export const SOLIDS: Partial<Record<string, Make>> = {
  "Wizard hat": hat,
  "Round glasses": glasses,
  Scarf: scarf,
  ...HATS,
};
