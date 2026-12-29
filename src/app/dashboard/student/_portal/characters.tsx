// The sixteen characters. The fox is the approved mark (Fox.tsx), and acts as Karman (components/portal/karman); the
// others are animals of their own (components/portal/animals; founder, 2026-12-25). A heron, a crane and a phoenix were
// tried and he did not like them: they are now the frog, the koala and the tiger.
import { AnimalArt } from "@/components/portal/animals/AnimalArt";
import { ANIMALS } from "@/components/portal/animals/animals";
import { Fox } from "@/components/portal/Fox";

export type FaceKind =
  | "fox"
  | "owl"
  | "rabbit"
  | "deer"
  | "bear"
  | "hedgehog"
  | "otter"
  | "squirrel"
  | "frog"
  | "badger"
  | "lynx"
  | "wolf"
  | "koala"
  | "redpanda"
  | "stag"
  | "tiger";

const NOTHING = {};

/** A character's face at rest, wearing nothing. */
export function Face({ kind, size }: { kind: FaceKind; size: number }) {
  if (kind === "fox") return <Fox size={size} />;
  return <AnimalArt animal={ANIMALS[kind]} size={size} solids={NOTHING} flats={NOTHING} />;
}
