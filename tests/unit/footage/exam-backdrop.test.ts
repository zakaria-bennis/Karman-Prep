// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { takeCard } from "@/app/dashboard/student/_portal/play/intro/introKit";

// The exam's last-question transition hides the quiz's glass once it is drawn on the shards' canvas.
// The film behind it (Footage.tsx, marked data-backdrop) must stay, or the valley blinks out.
function quiz(world: string) {
  const card = document.createElement("div");
  card.innerHTML = `${world}<main class="glass">Question</main>`;
  document.body.append(card);
  return card;
}

describe("taking the quiz card off the screen", () => {
  it("keeps the filmed descent's stage in view", () => {
    const card = quiz('<div class="world"><div data-backdrop></div></div>');
    takeCard(card);
    const [world, glass] = Array.from(card.children) as HTMLElement[];
    expect(world.style.visibility).toBe("");
    expect(glass.style.visibility).toBe("hidden");
  });

  it("keeps a stage that is itself the backdrop", () => {
    const card = quiz("<div data-backdrop></div>");
    takeCard(card);
    expect((card.children[0] as HTMLElement).style.visibility).toBe("");
  });

  it("still keeps the painted backdrop", () => {
    const card = quiz('<div><div class="kp-backdrop"></div></div>');
    takeCard(card);
    expect((card.children[0] as HTMLElement).style.visibility).toBe("");
  });

  it("stops the card taking presses", () => {
    const card = quiz("<div data-backdrop></div>");
    takeCard(card);
    expect(card.style.pointerEvents).toBe("none");
  });
});
