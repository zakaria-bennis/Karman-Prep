"use client";
// The way to an animal that is not in the first download (DressedAnimal.tsx).
import dynamic from "next/dynamic";
import {
  Component,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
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
/** Their file can fail to load (a dropped connection, a page from before a new version of the site). Then only the
 *  animal is missing: what stands in for it is drawn in its place, and the page stays. */
class Missing extends Component<{ instead: ReactNode; children: ReactNode }, { lost: boolean }> {
  state = { lost: false };
  static getDerivedStateFromError() {
    return { lost: true };
  }
  render() {
    return this.state.lost ? this.props.instead : this.props.children;
  }
}

/** An animal, or `instead` when it cannot be had. Once their file is here it is drawn at once, never a moment late.
 *  The server, and the browser while it takes the server's page over, must draw the same thing, so there it is
 *  always the one that can wait. */
export function DrawnAnimal({ instead, ...props }: AnimalProps & { instead: ReactNode }) {
  const takingOver = useSyncExternalStore(
    never,
    () => false,
    () => true
  );
  // kept for as long as it stands there: another component would begin its act again
  const [Drawn] = useState(() => (takingOver ? Later : (here ?? Later)));
  return (
    <Missing instead={instead}>
      <Drawn {...props} />
    </Missing>
  );
}
