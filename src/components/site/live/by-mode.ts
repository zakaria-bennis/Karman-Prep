// The day and night pictures (ByMode.tsx) at the light and dark button. Only the page's own mode is downloaded; the
// other is fetched when a pointer, a finger or the keyboard comes to the button. If a press is faster than the
// download, the old picture stays in the new one's place until it is there, so no screen goes blank.

/** The pictures of a mode, each beside its twin of the other mode. */
function pairs(ks: HTMLElement, when: "day" | "night") {
  const img = (el: Element | null) =>
    el instanceof HTMLImageElement ? el : (el?.querySelector("img") ?? null);
  return [...ks.querySelectorAll(`[data-when="${when}"]`)].flatMap((el) => {
    const one = img(el);
    const twin = img(when === "day" ? el.nextElementSibling : el.previousElementSibling);
    return one && twin ? [{ one, twin }] : [];
  });
}
const loaded = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

/** Fetches the other mode's twin of every picture that is already here. */
export function warmPictures(ks: HTMLElement) {
  for (const { one, twin } of pairs(ks, ks.dataset.mode === "dark" ? "day" : "night"))
    if (loaded(twin)) {
      one.decoding = "sync";
      one.setAttribute("loading", "eager");
    }
}

/** Right after the mode has changed: a picture still on its way shows its twin until it arrives. */
export function holdPictures(ks: HTMLElement) {
  for (const { one, twin } of pairs(ks, ks.dataset.mode === "dark" ? "night" : "day")) {
    if (loaded(one) || !loaded(twin)) continue;
    one.style.background = `url("${twin.currentSrc}") top / cover`;
    const done = () => {
      one.style.background = "";
    };
    one.addEventListener("load", done, { once: true });
    one.addEventListener("error", done, { once: true });
  }
}
