// The things a character can wear: 100 of them, every one a thing of its own (founder, 2026-11-16:
// not the same thing again in another color). Forty for the head, twenty for the eyes, twenty for
// the neck and twenty for the side, drawn in code (accessoryHead.tsx, accessoryRest.tsx) against a
// few points measured on each face (accessoryKit.tsx), or made as solids for the heads themselves
// (components/portal/animals), so each sits properly on all sixteen characters. A character wears one thing in each place.
// Every one on every face can be seen on one sheet at /dev/shell/sheet.
import { HATS } from "@/components/portal/animals/brims";
import { Fox } from "@/components/portal/Fox";
import { Karman, type Feeling } from "@/components/portal/karman/Karman";
import { FITS, type Slot } from "./accessoryKit";
import { KINDS, kindOf } from "./accessoryList";
import type { FaceKind } from "./characters";
import { DrawnAnimal } from "./drawnAnimal";

export type { Slot };
export const SLOTS: Record<Slot, string> = {
  head: "Head",
  eyes: "Eyes",
  neck: "Neck",
  side: "Side",
};

export type Accessory = { id: string; name: string; slot: Slot };
export const ACCESSORIES: Accessory[] = KINDS.map((kind, i) => ({
  id: String(i),
  name: kind.name,
  slot: kind.slot,
}));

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
  const rest = { outfit, size, narrow, feeling, start, wait };
  if (face !== "fox")
    return (
      <DrawnAnimal
        face={face}
        {...rest}
        // Karman stands in for one that did not load
        instead={<Dressed face="fox" {...rest} />}
      />
    );
  const worn = ORDER.flatMap((slot) => kindOf(outfit[slot] ?? "") ?? []);
  const hat = worn.map(({ name }) => HATS[name]).find(Boolean);
  const flat = worn.flatMap(({ name, draw }) => (draw ? <g key={name}>{draw(FITS.fox)}</g> : []));
  if (feeling)
    return (
      <Karman feeling={feeling} size={size} narrow={narrow} start={start} wait={wait} hat={hat}>
        {flat.length > 0 && flat}
      </Karman>
    );
  return (
    <span style={{ display: "block", flex: "none", width: size, height: (size * 128) / 120 }}>
      <Fox size={size} hat={hat}>
        {flat.length > 0 && flat}
      </Fox>
    </span>
  );
}
