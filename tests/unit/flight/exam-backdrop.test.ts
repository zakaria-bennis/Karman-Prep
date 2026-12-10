// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { takeCard } from "@/app/dashboard/student/_portal/play/intro/introKit";

// The exam's last-question transition hides the quiz's glass once it is drawn on the shards' canvas.
// The landscape behind it (PortalFlight, marked kp-backdrop) must stay, or the world blinks out.
function quiz(world: string) {
  const card = document.createElement("div");
  card.innerHTML = `${world}<main class="glass">Question</main>`;
  document.body.append(card);
  return card;
}

describe("taking the quiz card off the screen", () => {
  it("keeps the quiz's landscape in view", () => {
    const card = quiz('<div class="world"><div class="kp-backdrop kp-flight"></div></div>');
    takeCard(card);
    const [world, glass] = Array.from(card.children) as HTMLElement[];
    expect(world.style.visibility).toBe("");
    expect(glass.style.visibility).toBe("hidden");
  });

  it("still keeps the painted backdrop", () => {
    const card = quiz('<div><div class="kp-backdrop"></div></div>');
    takeCard(card);
    expect((card.children[0] as HTMLElement).style.visibility).toBe("");
  });

  it("stops the card taking presses", () => {
    const card = quiz('<div class="world"><div class="kp-backdrop"></div></div>');
    takeCard(card);
    expect(card.style.pointerEvents).toBe("none");
  });
});
