// Where a question's words are, whichever way they are laid out. A reading question is one block of words
// on a tablet held upright and two side by side: its passage ("lead") and its question ("stem", marked as
// the "ask" part). Highlights and pencil marks count letters, so they count them as in the one block, and a
// mark stays on its words when the tablet is turned (wave 1, 2027-01-01: it moved to other words, or
// went).

const WHOLE = "stem";
const LEAD = "lead";

const lengthOf = (el: Element | null | undefined) => el?.textContent?.length ?? 0;
const within = (root: Element, id: string) =>
  root.querySelector(`[data-ink-block="${CSS.escape(id)}"]`);

/** What a block on the page is called in a mark, and how many letters of the whole come before it. */
export function wordsOf(block: Element): { id: string; from: number } {
  const id = block.getAttribute("data-ink-block")!;
  if (id === LEAD) return { id: WHOLE, from: 0 };
  if (block.getAttribute("data-ink-part") !== "ask") return { id, from: 0 };
  const question = block.closest("[data-quiz-frame]");
  return { id, from: question ? lengthOf(within(question, LEAD)) : 0 };
}

/** The block of this pane that a mark's words can be in, with the letters that come before it. */
export function blockOf(pane: Element, id: string): { block: Element; from: number } | null {
  const block = within(pane, id) ?? (id === WHOLE ? within(pane, LEAD) : null);
  return block && { block, from: wordsOf(block).from };
}

/** As many letters as the block holds. */
export const lettersIn = lengthOf;
