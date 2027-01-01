"use client";
// The fifteen animals, dressed. They are 75 KB, and most students have the fox on, so they are not part of the portal's first
// download: accessories.tsx draws one through `useDrawnAnimal`, and a screen that shows them all (Rewards) imports this file
// itself. A student with an animal on is still sent it drawn, in the page.
import { useMemo, type ReactNode } from "react";
import { AnimalArt } from "@/components/portal/animals/AnimalArt";
import { ANIMALS, SOLIDS } from "@/components/portal/animals/animals";
import type { Solids } from "@/components/portal/animals/kinds";
import { FITS, type Slot } from "./accessoryKit";
import { kindOf } from "./accessoryList";
import { animalsAreHere, type AnimalProps } from "./drawnAnimal";

/** An animal with its own way of moving (components/portal/animals). What is not made for its head yet is a flat drawing,
 *  held where the head is. */
export function DressedAnimal({
  face,
  outfit: { head, eyes, neck, side },
  ...acting
}: AnimalProps) {
  const animal = ANIMALS[face];
  const { solids, flats, round } = useMemo(() => {
    const solids: Solids = {};
    const flats: Partial<Record<Slot, ReactNode>> = {};
    let round = false;
    for (const id of [head, eyes, neck, side]) {
      const kind = id === undefined ? undefined : kindOf(id);
      if (!kind) continue;
      const solid = SOLIDS[kind.name];
      if (solid) solids[kind.slot] = solid;
      else {
        flats[kind.slot] = kind.draw?.(FITS[face]);
        round ||= !!animal.round?.includes(kind.name);
      }
    }
    return { solids, flats, round };
  }, [animal, face, head, eyes, neck, side]);
  return <AnimalArt animal={animal} solids={solids} flats={flats} round={round} {...acting} />;
}

animalsAreHere(DressedAnimal);
