"use client";
// The way to an animal that is not in the first download (DressedAnimal.tsx).
import dynamic from "next/dynamic";
import { useState, useSyncExternalStore, type ComponentType } from "react";
import type { Acting, Outfit } from "./accessories";
import type { FaceKind } from "./characters";

export type AnimalProps = {
  face: Exclude<FaceKind, "fox">;
  outfit: Outfit;
  size: number;
} & Acting;

const Later = dynamic(() => import("./DressedAnimal").then((m) => m.DressedAnimal));
let here: ComponentType<AnimalProps> | null = null;
export const animalsAreHere = (drawn: ComponentType<AnimalProps>) => {
  here = drawn;
};

const never = () => () => {};
/** An animal. Once their file is here it is drawn at once, never a moment late. The server, and the browser while it takes
 *  the server's page over, must draw the same thing, so there it is always the one that can wait. */
export function DrawnAnimal(props: AnimalProps) {
  const takingOver = useSyncExternalStore(
    never,
    () => false,
    () => true
  );
  // kept for as long as it stands there: another component would begin its act again
  const [Drawn] = useState(() => (takingOver ? Later : (here ?? Later)));
  return <Drawn {...props} />;
}
