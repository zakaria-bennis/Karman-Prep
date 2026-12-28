/** Each state's scene, in its own chunk: a page loads only its own. */
import { Sharpness } from "@/lib/flight/sharpness";
import { World, type WorldOptions } from "./engine";
import type { StateScene } from "./scene";

const SCENES = {
  florida: () => import("./florida/scene").then((m) => m.FloridaScene),
  "south-carolina": () => import("./south-carolina/scene").then((m) => m.SouthCarolinaScene),
  "west-virginia": () => import("./west-virginia/scene").then((m) => m.WestVirginiaScene),
  georgia: () => import("./georgia/scene").then((m) => m.GeorgiaScene),
  kentucky: () => import("./kentucky/scene").then((m) => m.KentuckyScene),
  texas: () => import("./texas/scene").then((m) => m.TexasScene),
  tennessee: () => import("./tennessee/scene").then((m) => m.TennesseeScene),
  louisiana: () => import("./louisiana/scene").then((m) => m.LouisianaScene),
  alabama: () => import("./alabama/scene").then((m) => m.AlabamaScene),
} satisfies Record<
  string,
  () => Promise<{ load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): StateScene }>
>;
export type StateName = keyof typeof SCENES;

/** Draws a state's world on this canvas. Rejects where the device cannot draw it. */
export async function openWorld(name: StateName, canvas: HTMLCanvasElement, o: WorldOptions) {
  const Scene = await SCENES[name]();
  const sharp = new Sharpness();
  return new World(canvas, Scene.load(canvas, sharp.small, sharp.soft), sharp, o);
}
