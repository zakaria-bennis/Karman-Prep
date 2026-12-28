// The things a character can wear: 100 of them, every one a thing of its own (founder, 2026-11-16:
// not the same thing again in another color). Forty for the head, twenty for the eyes, twenty for
// the neck and twenty for the side, drawn in code (accessoryHead.tsx, accessoryRest.tsx) against a
// few points measured on each face (accessoryKit.tsx), so each sits properly on all sixteen
// characters. A character wears one thing in each place.
// Every one on every face can be seen on one sheet at /dev/shell/sheet.
import { useMemo, type ReactNode } from "react";
import { AnimalArt } from "@/components/portal/animals/AnimalArt";
import { ANIMALS, SOLIDS } from "@/components/portal/animals/animals";
import type { Animal, Solids } from "@/components/portal/animals/kinds";
import { Karman, type Feeling } from "@/components/portal/karman/Karman";
import { HEAD } from "./accessoryHead";
import { FITS, type Kind, type Slot } from "./accessoryKit";
import { EYES, NECK, SIDE } from "./accessoryRest";
import { Face, type FaceKind } from "./characters";

export type { Slot };
export const SLOTS: Record<Slot, string> = {
  head: "Head",
  eyes: "Eyes",
  neck: "Neck",
  side: "Side",
};

const KINDS: Kind[] = [...HEAD, ...EYES, ...NECK, ...SIDE];
export type Accessory = { id: string; name: string; slot: Slot };
export const ACCESSORIES: Accessory[] = KINDS.map((kind, i) => ({
  id: String(i),
  name: kind.name,
  slot: kind.slot,
}));
const byId = new Map(ACCESSORIES.map((a, i) => [a.id, KINDS[i]]));

/** What is worn: one thing, or none, in each place. */
export type Outfit = Partial<Record<Slot, string>>;
/** Drawn back to front: a scarf under a hat's brim, glasses over everything. */
const ORDER: Slot[] = ["neck", "side", "head", "eyes"];

/** What a character acts out where it stands. */
export type Acting = {
  feeling?: Feeling;
  /** It waits for this, then `wait` seconds more. */
  start?: boolean;
  wait?: number;
  /** Its width on a phone. */
  narrow?: number;
};
/** Whether a character shows its feelings itself. The others are still flat drawings, and cheer with their whole body. */
export const actsItself = (face: FaceKind) => face === "fox" || !!ANIMALS[face];

/** An animal with its own way of moving (components/portal/animals). What is not made for its head yet is a flat drawing,
 *  held where the head is. */
function DressedAnimal({
  animal,
  face,
  outfit: { head, eyes, neck, side },
  ...acting
}: { animal: Animal; face: FaceKind; outfit: Outfit; size: number } & Acting) {
  const { solids, flats, round } = useMemo(() => {
    const solids: Solids = {};
    const flats: Partial<Record<Slot, ReactNode>> = {};
    let round = false;
    for (const id of [head, eyes, neck, side]) {
      const kind = id === undefined ? undefined : byId.get(id);
      if (!kind) continue;
      const solid = SOLIDS[kind.name];
      if (solid) solids[kind.slot] = solid;
      else {
        flats[kind.slot] = kind.draw(FITS[face]);
        round ||= !!animal.round?.includes(kind.name);
      }
    }
    return { solids, flats, round };
  }, [animal, face, head, eyes, neck, side]);
  return <AnimalArt animal={animal} solids={solids} flats={flats} round={round} {...acting} />;
}

/** A character with what it is wearing. */
export function Dressed({
  face,
  outfit,
  size,
  feeling,
  start,
  wait,
  narrow,
}: { face: FaceKind; outfit: Outfit; size: number } & Acting) {
  const animal = ANIMALS[face];
  if (animal)
    return (
      <DressedAnimal
        animal={animal}
        face={face}
        outfit={outfit}
        size={size}
        narrow={narrow}
        feeling={feeling}
        start={start}
        wait={wait}
      />
    );
  const worn = ORDER.map((slot) => outfit[slot]).filter((id): id is string => id !== undefined);
  if (feeling && face === "fox")
    return (
      <Karman feeling={feeling} size={size} narrow={narrow} start={start} wait={wait}>
        {worn.map((id) => (
          <g key={id}>{byId.get(id)?.draw(FITS.fox)}</g>
        ))}
      </Karman>
    );
  return (
    <span
      style={{
        position: "relative",
        display: "block",
        flex: "none",
        width: size,
        height: (size * 128) / 120,
      }}
    >
      <Face kind={face} size={size} />
      {worn.length > 0 && (
        <svg
          viewBox="-60 -112 120 128"
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            overflow: "visible",
          }}
        >
          {worn.map((id) => (
            <g key={id}>{byId.get(id)?.draw(FITS[face])}</g>
          ))}
        </svg>
      )}
    </span>
  );
}
