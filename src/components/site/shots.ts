// The cards of a portal deck (ShotDeck.tsx), from a copy section's "titles" and "captions" lists: one per
// capture, in order. Kept apart from the deck so the pages, which render on the server, can call it.
import { list, type CopySection } from "@/lib/marketing/site-copy";
import type { Shot } from "./ShotDeck";

export function shotsOf(names: string[], words: CopySection): Shot[] {
  const titles = list(words.titles);
  const captions = list(words.captions);
  return names.map((name, i) => ({ name, title: titles[i] ?? "", caption: captions[i] ?? "" }));
}
